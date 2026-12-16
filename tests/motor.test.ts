import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cotar,
  type Catalogo,
  type Entrada,
  type PlanoCotado,
  type Resultado,
  type ResultadoOk,
} from "@/lib/motor";
import { dividirMeioParaCima } from "@/lib/motor/dinheiro";
import { normalizar } from "@/lib/motor/normalizar";

interface Caso {
  id: string;
  titulo: string;
  entrada: Entrada;
  esperado: Resultado;
}

const dados = JSON.parse(
  readFileSync(new URL("../docs/dados.json", import.meta.url), "utf8"),
) as Catalogo & { casos_de_conferencia: { casos: Caso[] } };
const catalogo: Catalogo = dados;

/** Carro no Paraná (P02), na 1ª faixa: Essencial 8200, Principal 12192, adesão 24999. */
const CLIO: Entrada = {
  data: "2026-12-14",
  base: "ligados-071",
  uf: "PR",
  tipo: "carro",
  marca: "Renault",
  modelo: "Clio Authentique Hi-Flex 1.0 16V 5p",
  ano_modelo: 2006,
  valor_fipe_centavos: 1_500_000,
};

const clio = (extra: Partial<Entrada> = {}): Entrada => ({ ...CLIO, ...extra });

/** Entrada na tabela antiga do Sudeste (18/09 a 29/09/2026). */
const sudesteAntigo = (extra: Partial<Entrada>): Entrada => ({
  ...CLIO,
  data: "2026-09-25",
  uf: "SP",
  ano_modelo: 2022,
  valor_fipe_centavos: 4_500_000,
  ...extra,
});

/** Copia o catálogo (sem as listas, que são grandes) e aplica a alteração. */
function alterado(mudar: (c: Catalogo) => void): Catalogo {
  const { listas_de_veiculos, ...resto } = catalogo;
  const copia: Catalogo = {
    regionais: structuredClone(resto.regionais),
    bases: structuredClone(resto.bases),
    categorias: structuredClone(resto.categorias),
    servicos: structuredClone(resto.servicos),
    adicionais: structuredClone(resto.adicionais),
    planos: structuredClone(resto.planos),
    tabelas: structuredClone(resto.tabelas),
    listas_de_veiculos: { ...listas_de_veiculos },
  };
  mudar(copia);
  return copia;
}

function ok(entrada: Entrada, cat: Catalogo = catalogo): ResultadoOk {
  const r = cotar(entrada, cat);
  if (r.status !== "ok") throw new Error(`esperava ok, veio ${JSON.stringify(r)}`);
  return r;
}

function plano(r: ResultadoOk, id: string): PlanoCotado {
  const p = r.planos.find((x) => x.plano === id);
  if (!p) throw new Error(`plano ${id} não apareceu`);
  return p;
}

const finais = (r: ResultadoOk) =>
  Object.fromEntries(r.planos.map((p) => [p.plano, p.mensalidade_final_centavos]));

const erro = (codigo: string) => ({ status: "erro", codigo });

const tabelaSul = (c: Catalogo) => c.tabelas.find((t) => t.id === "sul-2026-09-30")!;
const primeiraFaixaSul = (c: Catalogo) =>
  tabelaSul(c).faixas.find((f) => f.categoria === "carro" && f.fipe_de_centavos === 0)!;

describe("casos de conferência", () => {
  const { casos } = dados.casos_de_conferencia;

  it("são 10", () => expect(casos).toHaveLength(10));

  it.each(casos)("$id: $titulo", ({ entrada, esperado }) => {
    expect(cotar(entrada, catalogo)).toEqual(esperado);
  });
});

describe("regional e base (R1 a R3)", () => {
  it("aceita uf em minúscula e com espaço", () => {
    expect(ok(clio({ uf: " pr " })).regional).toBe("sul");
  });

  it("uf_sem_regional", () => {
    expect(cotar(clio({ uf: "XX" }), catalogo)).toEqual(erro("uf_sem_regional"));
  });

  it.each([undefined, null, "", " "])("uf_obrigatoria com uf = %j", (uf) => {
    expect(cotar(clio({ uf }), catalogo)).toEqual(erro("uf_obrigatoria"));
  });

  it("sem uf, base de uma regional só usa ela", () => {
    const cat = alterado((c) => {
      c.bases.find((b) => b.id === CLIO.base)!.regionais = ["sul"];
    });
    expect(ok(clio({ uf: undefined }), cat).regional).toBe("sul");
  });

  it("regional_fora_da_base", () => {
    const cat = alterado((c) => {
      c.bases.find((b) => b.id === CLIO.base)!.regionais = ["sul"];
    });
    expect(cotar(clio({ uf: "SP" }), cat)).toEqual(erro("regional_fora_da_base"));
  });

  it("base_inexistente", () => {
    expect(cotar(clio({ base: "nao-existe" }), catalogo)).toEqual(erro("base_inexistente"));
  });
});

describe("vigência (R4)", () => {
  it.each([
    ["2026-09-18", "sudeste-2026-09-18"],
    ["2026-09-29", "sudeste-2026-09-18"],
    ["2026-09-30", "sudeste-2026-09-30"],
  ])("SP em %s usa %s", (data, tabela) => {
    expect(ok(clio({ uf: "SP", data })).tabela).toBe(tabela);
  });

  it.each([
    ["SP", "2026-09-17"],
    ["PR", "2026-09-29"],
  ])("sem_tabela_vigente: %s em %s", (uf, data) => {
    expect(cotar(clio({ uf, data }), catalogo)).toEqual(erro("sem_tabela_vigente"));
  });

  it("com duas vigentes, vale a de vigente_de mais recente, em qualquer ordem", () => {
    const nova = (c: Catalogo) => ({
      ...structuredClone(tabelaSul(c)),
      id: "sul-nova",
      vigente_de: "2026-12-01",
    });
    const depois = alterado((c) => void c.tabelas.push(nova(c)));
    const antes = alterado((c) => void c.tabelas.unshift(nova(c)));
    expect(ok(CLIO, depois).tabela).toBe("sul-nova");
    expect(ok(CLIO, antes).tabela).toBe("sul-nova");
    expect(ok(clio({ data: "2026-11-30" }), antes).tabela).toBe("sul-2026-09-30");
  });
});

describe("categoria do veículo (R5 a R8)", () => {
  it("normaliza como nos exemplos do playbook", () => {
    expect(normalizar("VW - VolksWagen")).toBe("VWVOLKSWAGEN");
    expect(normalizar("Toro Freedom 2.0 16V")).toBe("TOROFREEDOM2016V");
    expect(normalizar("Citroën Ë-Jumpy")).toBe("CITROENEJUMPY");
  });

  it.each([
    ["T-Cross Sense 200 TSI 1.0 Flex 12V 5p Aut.", "caminhonete_especial"],
    ["Gol City (Trend) 1.0 Mi Total Flex 8V 4p", "carro"],
  ])("exemplo do playbook: VW %s cai em %s", (modelo, categoria) => {
    const r = ok(clio({ marca: "VW - VolksWagen", modelo, valor_fipe_centavos: 5_000_000 }));
    expect(r.categoria).toBe(categoria);
  });

  it("modelo de uma marca não vale em outra", () => {
    expect(cotar(clio({ marca: "Fiat" }), catalogo)).toMatchObject({
      status: "fora_da_tabela",
      motivo: "nao_coberto",
      categoria: null,
    });
  });

  it("o tipo limita as categorias: carro não é achado como moto", () => {
    expect(cotar(clio({ tipo: "moto" }), catalogo)).toMatchObject({ motivo: "nao_coberto" });
  });

  it("entre famílias, vence a mais longa, mesmo com desempate pior", () => {
    const cat = alterado((c) => {
      const marca = { marca: "TESTE", ano_minimo: null, versoes: [] };
      c.listas_de_veiculos["sul-2026-09-30"] = {
        caminhonete_especial: [{ ...marca, familias: ["COROLLA"] }],
        carro: [{ ...marca, familias: ["CO", "COROLLA CROSS"] }],
      };
    });
    const cotarModelo = (modelo: string) => ok(clio({ marca: "Teste", modelo }), cat).categoria;
    expect(cotarModelo("Corolla Cross XRE")).toBe("carro");
    expect(cotarModelo("Corolla XEi")).toBe("caminhonete_especial");
  });

  it("família vazia na lista não casa com tudo", () => {
    const cat = alterado((c) => {
      c.listas_de_veiculos["sul-2026-09-30"] = {
        carro: [{ marca: "TESTE", ano_minimo: null, versoes: [], familias: ["", " - "] }],
      };
    });
    expect(cotar(clio({ marca: "Teste", modelo: "Qualquer" }), cat)).toMatchObject({
      motivo: "nao_coberto",
    });
  });
});

describe("tabela antiga do Sudeste (R4, R6, R8, R11)", () => {
  it.each([
    // versão igual em carro (4) e importado (3)
    ["Fiat", "500 Cult 1.4 Flex 8V EVO Mec.", "importado", { principal: 27980 }],
    // versão igual em carro (4) e caminhonete (1)
    [
      "Fiat",
      "Pulse Drive 1.0 Turbo 200 Flex Aut.",
      "caminhonete_especial",
      { principal: 22330 },
    ],
    // família igual em carro (4) e caminhonete (1)
    ["Kia Motors", "Sportage EX 2.0 16V", "caminhonete_especial", { principal: 22330 }],
    // família igual em importado (3) e caminhonete (1)
    ["Peugeot", "3008 Griffe 1.6 TB 16V", "caminhonete_especial", { principal: 22330 }],
    // família igual em van (2) e caminhonete (1)
    ["Peugeot", "Boxer 2.3 TB Diesel", "caminhonete_especial", { principal: 22330 }],
  ])("desempate: %s %s cai em %s", (marca, modelo, categoria, mensalidades) => {
    const r = ok(sudesteAntigo({ marca, modelo }));
    expect(r.tabela).toBe("sudeste-2026-09-18");
    expect(r.categoria).toBe(categoria);
    expect(finais(r)).toEqual(mensalidades);
  });

  it("versão exata em carro vence a família COROLLA CROSS de caminhonete", () => {
    const exata = ok(
      sudesteAntigo({ marca: "Toyota", modelo: "Corolla Cross XRE 2.0 16V Flex Aut." }),
    );
    expect(exata.categoria).toBe("carro");
    expect(finais(exata)).toEqual({ essencial: 18905, principal: 22905 });

    const familia = ok(sudesteAntigo({ marca: "Toyota", modelo: "Corolla Cross Nova Versão" }));
    expect(familia.categoria).toBe("caminhonete_especial");
  });

  const cla = { marca: "Mercedes-Benz", modelo: "CLA-200 Urban 1.6 TB 16V/Flex Aut." };

  it("teto de importado é R$ 140 mil, com a borda incluída", () => {
    const noTeto = ok(sudesteAntigo({ ...cla, valor_fipe_centavos: 14_000_000 }));
    expect(finais(noTeto)).toEqual({ principal: 60930 });

    expect(cotar(sudesteAntigo({ ...cla, valor_fipe_centavos: 14_000_001 }), catalogo)).toEqual({
      status: "fora_da_tabela",
      regional: "sudeste",
      tabela: "sudeste-2026-09-18",
      categoria: "importado",
      motivo: "acima_do_teto",
      teto_centavos: 14_000_000,
      cobre_desde: null,
    });
  });

  it("teto de caminhonete também é R$ 140 mil; o de carro é R$ 150 mil", () => {
    const valor_fipe_centavos = 14_000_001;
    expect(
      cotar(
        sudesteAntigo({ marca: "Peugeot", modelo: "3008 Griffe", valor_fipe_centavos }),
        catalogo,
      ),
    ).toMatchObject({ categoria: "caminhonete_especial", teto_centavos: 14_000_000 });
    expect(finais(ok(sudesteAntigo({ valor_fipe_centavos })))).toEqual({
      essencial: 47350,
      principal: 52230,
    });
  });

  it("o mesmo importado volta a ter preço na tabela atual", () => {
    const r = ok(sudesteAntigo({ ...cla, data: "2026-09-30", valor_fipe_centavos: 14_000_001 }));
    expect(finais(r)).toEqual({ principal: 65430 });
  });
});

describe("ano mínimo (R9)", () => {
  it.each([
    ["Ford", "Escort GL 1.8", 1993],
    ["Nissan", "Sentra GXE 1.6", 1995],
  ])("%s %s cobre desde %i", (marca, modelo, minimo) => {
    const veiculo = { marca, modelo, valor_fipe_centavos: 1_000_000 };

    expect(cotar(clio({ ...veiculo, ano_modelo: minimo - 1 }), catalogo)).toEqual({
      status: "fora_da_tabela",
      regional: "sul",
      tabela: "sul-2026-09-30",
      categoria: "carro",
      motivo: "ano_nao_coberto",
      teto_centavos: null,
      cobre_desde: minimo,
    });
    expect(ok(clio({ ...veiculo, ano_modelo: minimo })).categoria).toBe("carro");
    expect(ok(clio({ ...veiculo, ano_modelo: undefined })).categoria).toBe("carro");
    expect(ok(clio({ ...veiculo, ano_modelo: null })).categoria).toBe("carro");
  });

  it("vale só na categoria: Ford F-1000 1985 (caminhonete) é coberta", () => {
    const r = ok(clio({ marca: "Ford", modelo: "F-1000 3.9", ano_modelo: 1985 }));
    expect(r.categoria).toBe("caminhonete_especial");
  });
});

describe("faixa e teto (R10, R11)", () => {
  it.each([
    [0, [0, 1_500_000], 8200, 12192],
    [1_500_000, [0, 1_500_000], 8200, 12192],
    [1_500_001, [1_500_001, 2_500_000], 9596, 13806],
    [2_500_000, [1_500_001, 2_500_000], 9596, 13806],
    [2_500_001, [2_500_001, 3_000_000], 10634, 15235],
  ])("FIPE %i cai na faixa %j", (valor_fipe_centavos, faixa, essencial, principal) => {
    const r = ok(clio({ valor_fipe_centavos }));
    expect(r.faixa).toEqual(faixa);
    expect(finais(r)).toEqual({ essencial, principal });
  });

  it("teto da moto: R$ 80 mil cota, um centavo a mais não", () => {
    const moto = { tipo: "moto" as const, marca: "Honda", modelo: "CB 500F" };
    expect(ok(clio({ ...moto, valor_fipe_centavos: 8_000_000 })).faixa[1]).toBe(8_000_000);
    expect(cotar(clio({ ...moto, valor_fipe_centavos: 8_000_001 }), catalogo)).toMatchObject({
      motivo: "acima_do_teto",
      teto_centavos: 8_000_000,
    });
  });

  it.each([
    ["caminhão, sem consultar lista", "caminhao", "Marca Qualquer", "Modelo Qualquer", "caminhao"],
    ["van", "carro", "Renault", "Master 2.3 dCi Furgão", "van"],
  ] as const)("sem_faixa: %s", (_, tipo, marca, modelo, categoria) => {
    expect(cotar(clio({ tipo, marca, modelo }), catalogo)).toEqual({
      status: "fora_da_tabela",
      regional: "sul",
      tabela: "sul-2026-09-30",
      categoria,
      motivo: "sem_faixa",
      teto_centavos: null,
      cobre_desde: null,
    });
  });
});

describe("planos (R12, R13)", () => {
  it("plano_indisponivel: importado não tem Essencial", () => {
    const entrada = clio({
      marca: "Jeep",
      modelo: "COMPASS SPORT T270 1.3 TB 4x2 Flex Aut.",
      valor_fipe_centavos: 9_938_800,
      plano: "essencial",
    });
    expect(cotar(entrada, catalogo)).toEqual(erro("plano_indisponivel"));
  });

  it("plano_indisponivel: plano que não existe", () => {
    expect(cotar(clio({ plano: "ouro" }), catalogo)).toEqual(erro("plano_indisponivel"));
  });

  it("fora da tabela vence plano_indisponivel", () => {
    const entrada = clio({ valor_fipe_centavos: 15_000_001, plano: "ouro" });
    expect(cotar(entrada, catalogo)).toMatchObject({ motivo: "acima_do_teto" });
  });

  it("sem_plano_na_faixa", () => {
    const cat = alterado((c) => void (primeiraFaixaSul(c).mensalidades = {}));
    expect(cotar(CLIO, cat)).toEqual(erro("sem_plano_na_faixa"));
  });

  it("plano que não atende a regional não aparece, e a ordem é a do cadastro", () => {
    const semPrincipal = alterado((c) => {
      c.planos.find((p) => p.id === "principal")!.regionais = ["norte"];
    });
    expect(ok(CLIO, semPrincipal).planos.map((p) => p.plano)).toEqual(["essencial"]);

    const invertido = alterado((c) => void (c.planos.find((p) => p.id === "principal")!.ordem = 1));
    expect(ok(CLIO, invertido).planos.map((p) => p.plano)).toEqual(["principal", "essencial"]);
  });
});

describe("adesão, participação e rastreador (R14 a R17)", () => {
  it("adesão própria da faixa vence a da tabela, inclusive zero", () => {
    for (const valor of [19_900, 0]) {
      const cat = alterado((c) => void (primeiraFaixaSul(c).adesao_centavos = valor));
      const r = ok(CLIO, cat);
      expect(r.adesao_final_centavos).toBe(valor);
      expect(r.planos.map((p) => p.adesao_original_centavos)).toEqual([valor, valor]);
    }
  });

  it("rastreador só informa, sem mudar preço", () => {
    const cat = alterado((c) => void (primeiraFaixaSul(c).cobra_rastreador = true));
    expect(ok(CLIO, cat)).toEqual({ ...ok(CLIO), cobra_rastreador: true });
  });

  it("participação: meio centavo pra cima (exemplo da R17)", () => {
    expect(ok(clio({ valor_fipe_centavos: 2_580_150 })).participacao).toEqual({
      tipo: "percentual",
      bps: 700,
      valor_centavos: 180_611,
    });
  });

  it("arredondamento com inteiros", () => {
    expect(dividirMeioParaCima(149, 100)).toBe(1);
    expect(dividirMeioParaCima(150, 100)).toBe(2);
    expect(dividirMeioParaCima(200, 100)).toBe(2);
    expect(dividirMeioParaCima(0, 100)).toBe(0);
  });
});

describe("adicionais (R19 a R21)", () => {
  const marcar = (essencial: string[]) => clio({ plano: "essencial", adicionais: { essencial } });

  it("cada plano tem os seus; original e adesão não mudam", () => {
    const r = ok(marcar(["vidros_75"]));
    expect(plano(r, "essencial")).toMatchObject({
      adicionais_marcados: ["vidros_75"],
      mensalidade_original_centavos: 8200,
      adicionais_centavos: 6000,
      mensalidade_final_centavos: 14200,
      adesao_final_centavos: 24999,
    });
    expect(plano(r, "principal").mensalidade_final_centavos).toBe(12192);
  });

  it("ignora o que não existe e não soma repetido", () => {
    const r = ok(marcar(["nao_existe", "vidros_75", "vidros_75"]));
    expect(plano(r, "essencial")).toMatchObject({
      adicionais_marcados: ["vidros_75"],
      adicionais_centavos: 6000,
    });
  });

  it("ignora adicional que existe no cadastro mas não na composição do plano", () => {
    const r = ok(
      clio({
        tipo: "moto",
        marca: "Honda",
        modelo: "CB 500F",
        adicionais: { motocicleta: ["uso_em_aplicativo", "vidros_75"] },
      }),
    );
    expect(plano(r, "motocicleta").adicionais_marcados).toEqual(["vidros_75"]);
  });

  it("o preço é o da composição da regional, não o do cadastro", () => {
    const cat = alterado((c) => {
      c.adicionais.find((a) => a.id === "vidros_75")!.preco_centavos = 99_999;
      c.planos
        .find((p) => p.id === "essencial")!
        .composicao.sul!.adicionais.find((a) => a.adicional === "vidros_75")!.preco_centavos = 7000;
    });
    expect(plano(ok(marcar(["vidros_75"]), cat), "essencial").adicionais_centavos).toBe(7000);
  });

  const comConflito = alterado((c) => {
    c.adicionais.find((a) => a.id === "carro_reserva_mais_15_dias")!.conflita_com = [
      "carro_reserva_mais_30_dias",
    ];
  });
  const par = ["carro_reserva_mais_30_dias", "carro_reserva_mais_15_dias"];

  it("adicionais_conflitantes, em qualquer ordem e mesmo em plano não escolhido", () => {
    const conflito = erro("adicionais_conflitantes");
    expect(cotar(marcar(par), comConflito)).toEqual(conflito);
    expect(cotar(marcar([...par].reverse()), comConflito)).toEqual(conflito);
    expect(
      cotar(clio({ plano: "principal", adicionais: { essencial: par } }), comConflito),
    ).toEqual(conflito);
  });

  it("conflito não vale entre planos diferentes, nem sem conflita_com", () => {
    const separados = clio({ adicionais: { essencial: [par[0]], principal: [par[1]] } });
    expect(cotar(separados, comConflito).status).toBe("ok");
    expect(plano(ok(marcar(par)), "essencial").adicionais_centavos).toBe(14_000);
  });
});

describe("cupom (R22)", () => {
  it.each([
    [5, 40290], // 42410 × 95% = 40289,5
    [10, 38169], // exato
    [15, 36049], // 42410 × 85% = 36048,5
  ])("%i%% em R$ 424,10 arredonda meio centavo pra cima", (cupom_pct, esperado) => {
    const r = ok(sudesteAntigo({ valor_fipe_centavos: 12_500_000, cupom_pct }));
    expect(plano(r, "essencial")).toMatchObject({
      mensalidade_original_centavos: 42410,
      mensalidade_final_centavos: esperado,
    });
  });

  it("incide sobre mensalidade + adicionais e não mexe em adesão nem participação", () => {
    const r = ok(clio({ cupom_pct: 10, adicionais: { essencial: ["vidros_75"] } }));
    expect(finais(r)).toEqual({ essencial: 12780, principal: 10973 });
    expect(plano(r, "essencial").adicionais_centavos).toBe(6000);
    expect(r.adesao_final_centavos).toBe(24999);
    expect(r.participacao.valor_centavos).toBe(150_000);
  });

  it.each([0, 1, 7, 20, -5, 10.5])("cupom %d é entrada_invalida", (cupom_pct) => {
    expect(cotar(clio({ cupom_pct }), catalogo)).toEqual(erro("entrada_invalida"));
  });

  it("cupom null é o mesmo que sem cupom", () => {
    expect(cotar(clio({ cupom_pct: null }), catalogo)).toEqual(cotar(CLIO, catalogo));
  });
});

describe("adesão combinada (R23)", () => {
  it("guarda a original e usa a combinada do plano escolhido", () => {
    const r = ok(clio({ plano: "principal", adesoes: { principal: 10_000, essencial: 5000 } }));
    expect(r.adesao_final_centavos).toBe(10_000);
    expect(plano(r, "principal")).toMatchObject({
      adesao_original_centavos: 24999,
      adesao_final_centavos: 10_000,
    });
    expect(plano(r, "essencial").adesao_final_centavos).toBe(5000);
  });

  it("zero é válido e pode ser maior que a de tabela", () => {
    const com = (principal: number) => ok(clio({ plano: "principal", adesoes: { principal } }));
    expect(com(0).adesao_final_centavos).toBe(0);
    expect(com(50_000).adesao_final_centavos).toBe(50_000);
  });

  it("sem plano escolhido, a da cotação é a de tabela", () => {
    const r = ok(clio({ adesoes: { principal: 10_000 } }));
    expect(r.adesao_final_centavos).toBe(24999);
    expect(plano(r, "principal").adesao_final_centavos).toBe(10_000);
  });

  it.each([-1, 10.5, Number.NaN])("adesão %d é entrada_invalida", (principal) => {
    expect(cotar(clio({ adesoes: { principal } }), catalogo)).toEqual(erro("entrada_invalida"));
  });
});

describe("entrada inválida", () => {
  it.each<[string, Partial<Entrada>]>([
    ["data fora do formato", { data: "14/12/2026" }],
    ["data que não existe", { data: "2026-02-30" }],
    ["tipo desconhecido", { tipo: "barco" as Entrada["tipo"] }],
    ["FIPE negativo", { valor_fipe_centavos: -1 }],
    ["FIPE com fração de centavo", { valor_fipe_centavos: 100.5 }],
    ["ano quebrado", { ano_modelo: 2006.5 }],
  ])("%s", (_, extra) => {
    expect(cotar(clio(extra), catalogo)).toEqual(erro("entrada_invalida"));
  });
});

describe("validade (R25)", () => {
  it.each([
    ["2026-12-28", "2027-01-04"],
    ["2028-02-25", "2028-03-03"],
  ])("%s vale até %s", (data, ate) => {
    expect(ok(clio({ data })).valida_ate).toBe(ate);
  });
});

describe("resultado detalhado (R18, R19)", () => {
  it("traz os textos dos serviços e os adicionais, sem mudar os números", () => {
    const entrada = clio({ plano: "essencial", adicionais: { essencial: ["vidros_75"] } });
    const r = cotar(entrada, catalogo, { detalhado: true });
    if (r.status !== "ok") throw new Error("esperava ok");
    expect(r).toMatchObject(ok(entrada));

    const [essencial] = r.planos;
    expect(essencial.nome).toBe("Essencial");
    expect(essencial.servicos).toHaveLength(essencial.qtd_servicos);
    expect(essencial.servicos[0]).toBe("Roubo, Furto e Perda Total: 100% da TABELA FIPE");
    expect(essencial.servicos).toContain(
      "Guincho/Reboque (até 24 utilizações por ano, consulte regras) — 200km de ida e 200km de volta",
    );
    expect(essencial.adicionais).toHaveLength(5);
    expect(essencial.adicionais.filter((a) => a.marcado)).toEqual([
      {
        adicional: "vidros_75",
        nome: "Vidros em geral: 75%",
        preco_centavos: 6000,
        marcado: true,
      },
    ]);
  });

  it("o Essencial do Sudeste não tem carro reserva nem para-brisa", () => {
    const servicos = (uf: string) => {
      const r = cotar(clio({ uf }), catalogo, { detalhado: true });
      return r.status === "ok" ? r.planos[0].servicos : [];
    };
    const exclusivos = servicos("PR").filter((s) => !servicos("SP").includes(s));
    expect(exclusivos).toEqual(
      expect.arrayContaining([
        "Carro reserva: 7 dias",
        expect.stringContaining("Para-brisa: 50%"),
      ]),
    );
  });
});

it("cotar não altera a entrada nem o catálogo", () => {
  const entrada = clio({ adicionais: { essencial: ["vidros_75", "carro_reserva_mais_15_dias"] } });
  const antes = JSON.stringify([entrada, catalogo]);
  cotar(entrada, catalogo, { detalhado: true });
  expect(JSON.stringify([entrada, catalogo])).toBe(antes);
});
