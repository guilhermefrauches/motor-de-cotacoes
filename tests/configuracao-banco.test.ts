import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { carregarCatalogo } from "@/lib/catalogo";
import { type Catalogo, cotar, type Entrada, type ResultadoDetalhado } from "@/lib/motor";
import { type BancoEmMemoria, criarBancoEmMemoria } from "./apoio/banco-em-memoria";

/**
 * O que o admin salva vale na cotação seguinte. Cada teste cota, grava pela mesma função que a
 * tela usa, com o RLS valendo, lê o catálogo de novo como vendedor e cota outra vez.
 */

let b: BancoEmMemoria;
beforeAll(async () => {
  b = await criarBancoEmMemoria();
}, 60_000);
beforeEach(() => b.banco.query("begin"));
afterEach(() => b.banco.query("rollback"));

const CLIO: Entrada = {
  data: "2026-12-16",
  base: "ligados-071",
  uf: "PR",
  tipo: "carro",
  marca: "Renault",
  modelo: "Clio Authentique Hi-Flex 1.0 16V 5p",
  ano_modelo: 2006,
  valor_fipe_centavos: 1_500_000,
};
const SUL = "sul-2026-09-30";

const ler = () => b.como("vendedor", () => carregarCatalogo(b.supabase, { marca: CLIO.marca }));
const cotarAgora = async (extra: Partial<Entrada> = {}) =>
  cotar({ ...CLIO, ...extra }, await ler(), { detalhado: true });

async function salvar(funcao: string, p: object, quem: "admin" | "vendedor" = "admin") {
  await b.banco.query("savepoint antes");
  const { error } = await b.como(quem, async () => {
    const r = await b.supabase.rpc(funcao, { p });
    // Como na API: a chamada que falha é desfeita inteira.
    if (r.error) await b.banco.query("rollback to savepoint antes");
    return r;
  });
  return error?.code;
}

function planosDe(r: ResultadoDetalhado) {
  if (r.status !== "ok") throw new Error(`esperava preço, veio ${JSON.stringify(r)}`);
  return r.planos;
}
const principal = (r: ResultadoDetalhado) => planosDe(r).find((p) => p.plano === "principal")!;

/** Os dados como a tela os devolve ao salvar sem mudar nada. */
function doPlano(c: Catalogo, id: string) {
  const { composicao, regionais, ...plano } = c.planos.find((p) => p.id === id)!;
  return {
    ...plano,
    nova: false,
    regionais: regionais.map((regional_id) => ({
      regional_id,
      servicos: composicao[regional_id]!.servicos.map((s) => ({
        servico_id: s.servico,
        detalhe: s.detalhe ?? null,
      })),
      adicionais: composicao[regional_id]!.adicionais.map((a) => ({
        adicional_id: a.adicional,
        preco_centavos: a.preco_centavos,
      })),
    })),
  };
}
function daTabela(c: Catalogo, id = SUL) {
  const t = c.tabelas.find((x) => x.id === id)!;
  return {
    id,
    nova: false,
    versao: 1,
    regional_id: t.regional,
    nome: t.nome,
    vigente_de: t.vigente_de,
    vigente_ate: t.vigente_ate,
    adesao_padrao_centavos: t.adesao_padrao_centavos,
    lista_id: t.lista_de_veiculos,
    faixas: t.faixas.map((f) => ({
      categoria_id: f.categoria,
      fipe_de_centavos: f.fipe_de_centavos,
      fipe_ate_centavos: f.fipe_ate_centavos,
      adesao_centavos: f.adesao_centavos,
      participacao_tipo: f.participacao.tipo,
      participacao_centavos: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
      participacao_bps: f.participacao.tipo === "percentual" ? f.participacao.bps : null,
      cobra_rastreador: f.cobra_rastreador,
      mensalidades: { ...f.mensalidades } as Record<string, number>,
    })),
  };
}
const faixaDoClio = (t: ReturnType<typeof daTabela>) =>
  t.faixas.find(
    (f) =>
      f.categoria_id === "carro" &&
      f.fipe_de_centavos <= CLIO.valor_fipe_centavos &&
      CLIO.valor_fipe_centavos <= f.fipe_ate_centavos,
  )!;

describe("salvar sem mudar nada não muda a cotação", () => {
  it("plano e tabela de preço", async () => {
    const antes = await cotarAgora();
    const c = await ler();
    for (const p of c.planos) expect(await salvar("salvar_plano", doPlano(c, p.id))).toBeUndefined();
    for (const t of c.tabelas) {
      expect(await salvar("salvar_tabela_preco", daTabela(c, t.id))).toBeUndefined();
    }
    expect(await cotarAgora()).toEqual(antes);
    // Faixas de categorias diferentes podem começar no mesmo valor: ali a ordem não importa.
    const emOrdem = ({ tabelas }: Catalogo) =>
      tabelas.map((t) => ({
        ...t,
        faixas: t.faixas.toSorted((x, y) => x.categoria.localeCompare(y.categoria)),
      }));
    expect(emOrdem(await ler())).toEqual(emOrdem(c));
    expect((await ler()).planos).toEqual(c.planos);
  });
});

describe("regionais e bases", () => {
  it("estado passa para outra regional, que perde o estado na mesma gravação", async () => {
    expect(await cotarAgora()).toMatchObject({ regional: "sul", tabela: SUL });
    const { regionais } = await ler();
    const sudeste = regionais.find((r) => r.id === "sudeste")!;
    expect(
      await salvar("salvar_regional", { ...sudeste, nova: false, ufs: [...sudeste.ufs, "PR"] }),
    ).toBeUndefined();
    expect(await cotarAgora()).toMatchObject({
      regional: "sudeste",
      tabela: "sudeste-2026-09-30",
    });
    expect((await ler()).regionais.find((r) => r.id === "sul")!.ufs).toEqual(["RS", "SC"]);
  });

  it("estado retirado de todas as regionais deixa de cotar", async () => {
    await salvar("salvar_regional", { id: "sul", nova: false, nome: "Sul", ufs: ["RS", "SC"] });
    expect(await cotarAgora()).toEqual({ status: "erro", codigo: "uf_sem_regional" });
  });

  it("base deixa de atender a regional", async () => {
    const base = (await ler()).bases.find((x) => x.id === CLIO.base)!;
    await salvar("salvar_base", { ...base, nova: false, regionais: ["norte", "nordeste"] });
    expect(await cotarAgora()).toEqual({ status: "erro", codigo: "regional_fora_da_base" });
    // Com uma regional só, o estado deixa de ser obrigatório (R2).
    await salvar("salvar_base", { ...base, nova: false, regionais: ["sul"] });
    expect(await cotarAgora({ uf: null })).toMatchObject({ status: "ok", regional: "sul" });
  });
});

describe("serviços, adicionais e planos", () => {
  it("serviço renomeado, retirado e reordenado", async () => {
    const antes = principal(await cotarAgora()).servicos;
    const plano = doPlano(await ler(), "principal");
    const servicos = plano.regionais.find((r) => r.regional_id === "sul")!.servicos;

    await b.como("admin", () =>
      b.banco.query("update public.servicos set nome = 'Nome novo' where id = $1", [
        servicos[0].servico_id,
      ]),
    );
    expect(principal(await cotarAgora()).servicos[0]).toContain("Nome novo");

    servicos.reverse().pop();
    expect(await salvar("salvar_plano", plano)).toBeUndefined();
    expect(principal(await cotarAgora()).servicos).toEqual(antes.slice(1).reverse());
  });

  it("preço do adicional só muda a cotação quando vai também para os planos", async () => {
    const adicionais = { principal: ["vidros_75"] };
    const vidros = (await ler()).adicionais.find((a) => a.id === "vidros_75")!;
    const antes = principal(await cotarAgora({ adicionais })).mensalidade_final_centavos;
    const novo = { ...vidros, nova: false, preco_centavos: vidros.preco_centavos + 1_001 };

    await salvar("salvar_adicional", { ...novo, aplicar_nos_planos: false });
    expect(principal(await cotarAgora({ adicionais })).mensalidade_final_centavos).toBe(antes);
    await salvar("salvar_adicional", { ...novo, aplicar_nos_planos: true });
    expect(principal(await cotarAgora({ adicionais })).mensalidade_final_centavos).toBe(
      antes + 1_001,
    );
  });

  it("conflito novo entre dois adicionais, e depois retirado", async () => {
    const [a, outro] = (await ler()).adicionais;
    const adicionais = { principal: [a.id, outro.id] };
    expect(await cotarAgora({ adicionais })).toMatchObject({ status: "ok" });

    const p = { ...a, nova: false, aplicar_nos_planos: false };
    await salvar("salvar_adicional", { ...p, conflita_com: [outro.id] });
    expect(await cotarAgora({ adicionais })).toEqual({
      status: "erro",
      codigo: "adicionais_conflitantes",
    });
    await salvar("salvar_adicional", { ...p, conflita_com: [] });
    expect(await cotarAgora({ adicionais })).toMatchObject({ status: "ok" });
  });

  it("plano deixa de atender a regional, e muda de ordem", async () => {
    const plano = doPlano(await ler(), "principal");
    await salvar("salvar_plano", { ...plano, ordem: 0 });
    expect(planosDe(await cotarAgora())[0].plano).toBe("principal");

    plano.regionais = plano.regionais.filter((r) => r.regional_id !== "sul");
    await salvar("salvar_plano", plano);
    expect(planosDe(await cotarAgora()).map((p) => p.plano)).toEqual(["essencial"]);
    expect(planosDe(await cotarAgora({ uf: "SP" })).map((p) => p.plano)).toContain("principal");
  });

  it("plano novo aparece quando ganha preço na faixa", async () => {
    const c = await ler();
    const novo = { ...doPlano(c, "principal"), id: "ouro", nova: true, nome: "Ouro", ordem: 999 };
    expect(await salvar("salvar_plano", novo)).toBeUndefined();
    expect(planosDe(await cotarAgora())).toHaveLength(2);

    const tabela = daTabela(c);
    faixaDoClio(tabela).mensalidades.ouro = 55_555;
    await salvar("salvar_tabela_preco", tabela);
    expect(planosDe(await cotarAgora()).at(-1)).toMatchObject({
      nome: "Ouro",
      mensalidade_final_centavos: 55_555,
    });
  });

  it("plano com preço nas tabelas não troca de tipo de veículo", async () => {
    const plano = doPlano(await ler(), "principal");
    expect(await salvar("salvar_plano", { ...plano, tipo_veiculo: "moto" })).toBe("23514");
  });
});

describe("tabelas de preço", () => {
  it("mensalidade, participação e adesão da faixa", async () => {
    const tabela = daTabela(await ler());
    Object.assign(faixaDoClio(tabela), {
      mensalidades: { principal: 20_001 },
      participacao_tipo: "percentual",
      participacao_centavos: null,
      participacao_bps: 725,
      adesao_centavos: 12_345,
      cobra_rastreador: true,
    });
    expect(await salvar("salvar_tabela_preco", tabela)).toBeUndefined();

    const r = await cotarAgora({ cupom_pct: 10 });
    expect(r).toMatchObject({
      participacao: { tipo: "percentual", bps: 725, valor_centavos: 108_750 },
      cobra_rastreador: true,
    });
    // Sem mensalidade na faixa, o Essencial some (R12).
    expect(planosDe(r)).toHaveLength(1);
    expect(principal(r)).toMatchObject({
      mensalidade_original_centavos: 20_001,
      mensalidade_final_centavos: 18_001,
      adesao_final_centavos: 12_345,
    });
  });

  it("adesão padrão da tabela", async () => {
    await salvar("salvar_tabela_preco", {
      ...daTabela(await ler()),
      adesao_padrao_centavos: 9_900,
    });
    expect(principal(await cotarAgora()).adesao_final_centavos).toBe(9_900);
  });

  it("limite entre duas faixas, exato nas duas pontas", async () => {
    const tabela = daTabela(await ler());
    const faixa = faixaDoClio(tabela);
    const seguinte = tabela.faixas.find(
      (f) => f.categoria_id === "carro" && f.fipe_de_centavos === faixa.fipe_ate_centavos + 1,
    )!;
    faixa.mensalidades.principal = 11_111;
    seguinte.mensalidades.principal = 22_222;
    faixa.fipe_ate_centavos = 1_550_000;
    seguinte.fipe_de_centavos = 1_550_001;
    expect(await salvar("salvar_tabela_preco", tabela)).toBeUndefined();

    const em = async (valor_fipe_centavos: number) =>
      principal(await cotarAgora({ valor_fipe_centavos })).mensalidade_final_centavos;
    expect(await em(1_550_000)).toBe(11_111);
    expect(await em(1_550_001)).toBe(22_222);
  });

  it("tirar a última faixa baixa o teto", async () => {
    const tabela = daTabela(await ler());
    const teto = Math.max(
      ...tabela.faixas.filter((f) => f.categoria_id === "carro").map((f) => f.fipe_ate_centavos),
    );
    expect(await cotarAgora({ valor_fipe_centavos: teto })).toMatchObject({ status: "ok" });
    tabela.faixas = tabela.faixas.filter(
      (f) => f.categoria_id !== "carro" || f.fipe_ate_centavos !== teto,
    );
    await salvar("salvar_tabela_preco", tabela);
    expect(await cotarAgora({ valor_fipe_centavos: teto })).toMatchObject({
      status: "fora_da_tabela",
      motivo: "acima_do_teto",
    });
  });

  it("nova vigência a partir de amanhã: hoje usa a atual; amanhã, a nova", async () => {
    const antes = principal(await cotarAgora()).mensalidade_final_centavos;
    const nova = { ...daTabela(await ler()), id: "nova", nova: true, vigente_de: "2026-12-17" };
    faixaDoClio(nova).mensalidades.principal = 33_333;
    expect(await salvar("salvar_tabela_preco", nova)).toBeUndefined();

    expect(principal(await cotarAgora()).mensalidade_final_centavos).toBe(antes);
    const amanha = await cotarAgora({ data: "2026-12-17" });
    expect(amanha).toMatchObject({ tabela: "nova" });
    expect(principal(amanha).mensalidade_final_centavos).toBe(33_333);
  });

  it("encerrar a vigência deixa a regional sem tabela", async () => {
    await salvar("salvar_tabela_preco", { ...daTabela(await ler()), vigente_ate: "2026-12-15" });
    expect(await cotarAgora()).toEqual({ status: "erro", codigo: "sem_tabela_vigente" });
  });

  it("erro na última faixa não grava nada", async () => {
    const antes = await ler();
    const tabela = { ...daTabela(antes), nome: "Não pode ficar" };
    faixaDoClio(tabela).mensalidades.principal = 1;
    tabela.faixas.push(structuredClone(tabela.faixas.at(-1)!));
    expect(await salvar("salvar_tabela_preco", tabela)).toBe("23P01");
    expect(await ler()).toEqual(antes);
  });

  it("quem abriu a tabela antes de outra pessoa salvar não apaga o trabalho dela", async () => {
    const tabela = daTabela(await ler());
    expect(await salvar("salvar_tabela_preco", { ...tabela, nome: "Primeira" })).toBeUndefined();
    expect(await salvar("salvar_tabela_preco", { ...tabela, nome: "Segunda" })).toBe("P0409");
    expect((await ler()).tabelas.find((t) => t.id === SUL)!.nome).toBe("Primeira");
    expect(await salvar("salvar_tabela_preco", { ...tabela, versao: 2 })).toBeUndefined();
  });
});

describe("quem pode salvar", () => {
  it("vendedor é recusado em todas as funções, e item apagado não volta", async () => {
    const c = await ler();
    const casos: [string, object][] = [
      ["salvar_regional", { ...c.regionais[0], nova: false }],
      ["salvar_base", { ...c.bases[0], nova: false }],
      ["salvar_adicional", { ...c.adicionais[0], nova: false, aplicar_nos_planos: true }],
      ["salvar_plano", doPlano(c, "principal")],
      ["salvar_tabela_preco", daTabela(c)],
    ];
    for (const [funcao, p] of casos) {
      expect(await salvar(funcao, p, "vendedor"), funcao).toBe("42501");
      expect(await salvar(funcao, { ...p, id: "nao-existe" }), funcao).toBe("P0002");
    }
    expect(await ler()).toEqual(c);
  });
});

describe("usuários e funil", () => {
  it("o último admin ativo não é desativado, rebaixado nem apagado", async () => {
    const tentar = async (sql: string) => {
      await b.banco.query("savepoint s");
      try {
        await b.como("admin", () => b.banco.query(sql));
        return "passou";
      } catch (erro) {
        await b.banco.query("rollback to savepoint s");
        return (erro as { code: string }).code;
      }
    };
    const eu = `where id = '${b.ids.admin}'`;
    expect(await tentar(`update public.perfis set ativo = false ${eu}`)).toBe("P0001");
    expect(
      await tentar(`update public.perfis set papel = 'vendedor', base_id = 'ligados-071' ${eu}`),
    ).toBe("P0001");
    expect(await tentar(`update public.perfis set nome = 'Outro nome' ${eu}`)).toBe("passou");

    // Com um segundo admin ativo, o primeiro pode sair; o segundo, não.
    const outro = `where id = '${b.ids.vendedor}'`;
    expect(await tentar(`update public.perfis set papel = 'admin' ${outro}`)).toBe("passou");
    expect(await tentar(`update public.perfis set ativo = false ${outro}`)).toBe("passou");
    expect(await tentar(`update public.perfis set ativo = false ${eu}`)).toBe("P0001");
  });

  it("motivo da perda é obrigatório em Perdida e proibido nas outras etapas", async () => {
    await b.como("vendedor", () =>
      b.banco.query(
        `insert into public.negociacoes
           (base_id, cliente_nome, cliente_celular, tipo, marca, modelo, valor_fipe_centavos)
         select base_id, 'Maria', '11999999999', 'carro', 'X', 'Y', 1
         from public.perfis where id = $1`,
        [b.ids.vendedor],
      ),
    );
    const mover = async (etapa: string, motivo: string | null, detalhe: string | null = null) => {
      await b.banco.query("savepoint s");
      try {
        await b.como("vendedor", () =>
          b.banco.query(
            "update public.negociacoes set etapa = $1, motivo_perda = $2, perda_detalhe = $3",
            [etapa, motivo, detalhe],
          ),
        );
        return "passou";
      } catch (erro) {
        await b.banco.query("rollback to savepoint s");
        return (erro as { code: string }).code;
      }
    };
    expect(await mover("perdida", null)).toBe("23514");
    expect(await mover("perdida", "inventado")).toBe("23514");
    expect(await mover("perdida", "outro")).toBe("23514");
    expect(await mover("perdida", "outro", " ")).toBe("23514");
    expect(await mover("venda", "preco")).toBe("23514");
    expect(await mover("perdida", "outro", "Vendeu o carro")).toBe("passou");
    expect(await mover("em_negociacao", "preco")).toBe("23514");
    expect(await mover("em_negociacao", null)).toBe("passou");
  });
});
