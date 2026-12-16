import { describe, expect, it } from "vitest";
import { recortarCatalogo } from "@/lib/catalogo";
import {
  alternarAdicional,
  conferirEscolhas,
  type Escolhas,
  montarEntrada,
  resumirResultado,
  SEM_ESCOLHAS,
} from "@/lib/cotacao/escolhas";
import { explicar } from "@/lib/cotacao/explicar";
import { montarRetrato } from "@/lib/cotacao/retrato";
import {
  cotar,
  MENSAGENS_ERRO,
  type CodigoErro,
  type Entrada,
  type MotivoForaDaTabela,
} from "@/lib/motor";
import { lerDados } from "../scripts/lib/dados";

const { casos_de_conferencia, ...catalogo } = lerDados();
const casos = casos_de_conferencia.casos as { id: string; entrada: Entrada; esperado: unknown }[];

describe("catálogo recortado", () => {
  it.each(casos.map((c) => [c.id, c] as const))("caso %s dá o mesmo resultado", (_, caso) => {
    const recorte = recortarCatalogo(catalogo, caso.entrada);
    expect(cotar(caso.entrada, recorte)).toEqual(caso.esperado);
    expect(cotar(caso.entrada, recorte, { detalhado: true })).toEqual(
      cotar(caso.entrada, catalogo, { detalhado: true }),
    );
  });

  it("dá o mesmo erro quando não há regional", () => {
    const entrada = casos[0].entrada;
    for (const mudanca of [{ uf: null }, { uf: "XX" }, { base: "nenhuma" }, { uf: "sp" }]) {
      const e = { ...entrada, ...mudanca };
      expect(cotar(e, recortarCatalogo(catalogo, e))).toEqual(cotar(e, catalogo));
    }
  });

  it("leva só a tabela e a lista da regional", () => {
    const recorte = recortarCatalogo(catalogo, {
      base: "ligados-071",
      uf: "SP",
      data: "2026-12-15",
    });
    expect(recorte.tabelas.map((t) => t.id)).toHaveLength(1);
    expect(Object.keys(recorte.listas_de_veiculos)).toEqual([recorte.tabelas[0].lista_de_veiculos]);
  });
});

describe("adicionais que não vão juntos", () => {
  const adicionais = [
    { id: "a", nome: "A", preco_centavos: 1, conflita_com: ["b"] },
    { id: "b", nome: "B", preco_centavos: 1, conflita_com: [] },
    { id: "c", nome: "C", preco_centavos: 1, conflita_com: [] },
  ];
  it("troca nos dois sentidos, mesmo cadastrado em um só", () => {
    expect(alternarAdicional(["b", "c"], "a", adicionais)).toEqual({
      marcados: ["c", "a"],
      retirados: ["b"],
    });
    expect(alternarAdicional(["a"], "b", adicionais)).toEqual({
      marcados: ["b"],
      retirados: ["a"],
    });
  });
  it("desmarca e marca sem conflito", () => {
    expect(alternarAdicional(["a", "c"], "a", adicionais)).toEqual({
      marcados: ["c"],
      retirados: [],
    });
    expect(alternarAdicional(["a"], "c", adicionais)).toEqual({
      marcados: ["a", "c"],
      retirados: [],
    });
  });
});

describe("explicação de cada motivo", () => {
  const contexto = { valorFipe: 16_736_800, categorias: catalogo.categorias };
  const fora = (motivo: MotivoForaDaTabela, extra = {}) =>
    explicar(
      {
        status: "fora_da_tabela",
        regional: "sul",
        tabela: "t",
        categoria: "van",
        motivo,
        teto_centavos: null,
        cobre_desde: null,
        ...extra,
      },
      contexto,
    );

  it("diz o teto, o ano e a categoria", () => {
    expect(fora("acima_do_teto", { teto_centavos: 15_000_000 }).texto.replace(/\s/g, " ")).toBe(
      "Esse veículo vale R$ 167.368,00 e a tabela cobre até R$ 150.000,00.",
    );
    expect(fora("ano_nao_coberto", { cobre_desde: 1993 }).texto).toContain("a partir de 1993");
    expect(fora("sem_faixa").titulo).toBe("Ainda não temos preço para van");
    expect(fora("nao_coberto").corrigir).toBe(true);
  });

  it("nunca mostra o código técnico", () => {
    for (const codigo of Object.keys(MENSAGENS_ERRO) as CodigoErro[]) {
      const e = explicar({ status: "erro", codigo }, contexto);
      expect(e.titulo && e.texto).toBeTruthy();
      expect(e.titulo + e.texto).not.toMatch(/_/);
    }
  });
});

describe("retrato (R26)", () => {
  const negociacao = {
    id: "n",
    vendedor_id: "v",
    base_id: "ligados-071",
    etapa: "novo_lead" as const,
    motivo_perda: null,
    perda_detalhe: null,
    cliente_nome: "Maria",
    cliente_celular: "11987654321",
    cliente_email: null,
    placa: "ABC1D23",
    tipo: "carro" as const,
    marca: "Renault",
    modelo: "Clio Authentique Hi-Flex 1.0 16V 5p",
    ano_modelo: 2006,
    valor_fipe_centavos: 1_500_000,
    uf: "PR",
  };
  const data = "2026-12-14";
  const escolhas = {
    plano: "principal",
    adicionais: { principal: ["vidros_75"] },
    adesoes: { principal: 15_000 },
    cupom_pct: 10,
  };
  const calcular = (n: typeof negociacao, e: Escolhas) =>
    cotar(montarEntrada(n, data, e), catalogo, { detalhado: true });
  const retratar = (n: typeof negociacao, e: Escolhas) => {
    const resultado = calcular(n, e);
    if (resultado.status === "erro") throw new Error(resultado.codigo);
    const { cupom_pct } = e;
    const cotadoPor = { id: "v", nome: "Ana", whatsapp: "não pode ir para o retrato" };
    return montarRetrato({ negociacao: n, data, cupom_pct, resultado, catalogo, cotadoPor });
  };

  it("guarda tudo o que a regra pede", () => {
    const r = retratar(negociacao, escolhas);
    expect(r).toMatchObject({
      data,
      cotado_por: { id: "v", nome: "Ana" },
      cliente: { nome: "Maria" },
      veiculo: { placa: "ABC1D23", valor_fipe_centavos: 1_500_000, ano_modelo: 2006, uf: "PR" },
      regional: { id: "sul", nome: "Sul" },
      categoria: { id: "carro", nome: "Carro" },
      status: "ok",
      motivo: null,
      participacao: { valor_centavos: 150_000 },
      adesao_original_centavos: 24_999,
      adesao_final_centavos: 15_000,
      valida_ate: "2026-12-21",
    });
    expect(r.faixa?.ate_centavos).toBeGreaterThanOrEqual(1_500_000);
    expect(r.planos.map((p) => [p.nome, p.escolhido])).toEqual([
      ["Essencial", false],
      ["Principal", true],
    ]);
    expect(r.planos[1]).toMatchObject({
      mensalidade_original_centavos: 12_192,
      cupom_pct: 10,
      mensalidade_final_centavos: 16_373,
      adesao_original_centavos: 24_999,
      adesao_final_centavos: 15_000,
    });
    expect(r.planos[1].servicos).toHaveLength(21);
    expect(r.planos[1].adicionais.filter((a) => a.marcado).map((a) => a.nome)).toEqual([
      "Vidros em geral: 75%",
    ]);
    expect(r.planos[1].adicionais.length).toBeGreaterThan(1);
    expect(JSON.stringify(r)).not.toContain("não pode ir");
  });

  it("fora da tabela vai sem planos e com o motivo", () => {
    expect(
      retratar({ ...negociacao, valor_fipe_centavos: 99_900_000 }, SEM_ESCOLHAS),
    ).toMatchObject({
      status: "fora_da_tabela",
      motivo: "acima_do_teto",
      teto_centavos: 15_000_000,
      planos: [],
      valida_ate: null,
      adesao_final_centavos: null,
    });
  });

  it("o resumo muda com qualquer valor diferente", () => {
    const resumo = (extra: Partial<Escolhas>) =>
      resumirResultado(calcular(negociacao, { ...escolhas, ...extra }));
    const original = resumo({});
    expect(resumo({})).toBe(original);
    for (const extra of [
      { cupom_pct: 5 },
      { plano: "essencial" },
      { adesoes: {} },
      { adicionais: {} },
    ]) {
      expect(resumo(extra)).not.toBe(original);
    }
  });

  it("o resumo muda quando sai um serviço ou muda um adicional, mesmo com o total igual", () => {
    const resumo = (mexer: (c: typeof catalogo) => void) => {
      const outro = structuredClone(catalogo);
      mexer(outro);
      const entrada = montarEntrada(negociacao, "2026-12-15", escolhas);
      return resumirResultado(cotar(entrada, outro, { detalhado: true }));
    };
    const original = resumo(() => {});
    const composicoes = (c: typeof catalogo) =>
      c.planos.flatMap((p) => Object.values(p.composicao).filter((x) => !!x));
    expect(resumo((c) => composicoes(c).forEach((x) => x.servicos.pop()))).not.toBe(original);
    expect(
      resumo((c) =>
        composicoes(c).forEach((x) =>
          x.adicionais
            .filter((a) => !escolhas.adicionais.principal.includes(a.adicional))
            .forEach((a) => a.preco_centavos++),
        ),
      ),
    ).not.toBe(original);
  });

  it("recusa escolhas fora do formato", () => {
    expect(conferirEscolhas(escolhas)).toEqual(escolhas);
    expect(conferirEscolhas(SEM_ESCOLHAS)).toEqual(SEM_ESCOLHAS);
    for (const ruim of [
      null,
      "x",
      { ...escolhas, adesoes: { principal: -1 } },
      { ...escolhas, adesoes: { principal: 1.5 } },
      { ...escolhas, adicionais: { principal: "vidros_75" } },
      { ...escolhas, cupom_pct: "10" },
    ]) {
      expect(conferirEscolhas(ruim)).toBeNull();
    }
  });
});
