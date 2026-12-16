import { describe, expect, it } from "vitest";
import { conferir } from "@/lib/configuracao/regras";
import {
  avisosDasFaixas,
  categoriaComErro,
  type DadosDaTabela,
  diaSeguinte,
  esquemaTabela,
  type FaixaEditada,
  mudarFim,
  proximaFaixa,
  situacaoDaTabela,
} from "@/lib/configuracao/tabela";

const faixa = (de: number | null, ate: number | null, extra: Partial<FaixaEditada> = {}) => ({
  categoria_id: "carro",
  fipe_de_centavos: de,
  fipe_ate_centavos: ate,
  adesao_centavos: null,
  participacao_tipo: "fixa" as const,
  participacao_centavos: 100,
  participacao_bps: null,
  cobra_rastreador: false,
  mensalidades: { principal: 1 },
  ...extra,
});
const tabela = (faixas: FaixaEditada[], extra: Partial<DadosDaTabela> = {}): DadosDaTabela => ({
  versao: 1,
  regional_id: "sul",
  lista_id: "lista",
  nome: "Tabela",
  vigente_de: "2026-12-16",
  vigente_ate: "",
  adesao_padrao_centavos: 0,
  faixas,
  ...extra,
});
const errosDe = (t: unknown) => conferir(esquemaTabela, t).erros;

describe("conferência da tabela", () => {
  it("aceita faixas encostadas e categorias diferentes no mesmo valor", () => {
    const t = tabela([faixa(0, 100), faixa(101, 200), faixa(0, 200, { categoria_id: "moto" })]);
    expect(errosDe(t)).toBeUndefined();
  });

  it("recusa sobreposição até de um centavo, em qualquer ordem, e aponta a faixa", () => {
    expect(errosDe(tabela([faixa(0, 100), faixa(100, 200)]))).toEqual({
      "faixas.1.fipe_de_centavos": "Começa dentro de outra faixa",
    });
    expect(Object.keys(errosDe(tabela([faixa(100, 200), faixa(0, 100)])) ?? {})).toEqual([
      "faixas.0.fipe_de_centavos",
    ]);
  });

  it("recusa campo vazio, fim antes do início e valores fora do limite", () => {
    expect(errosDe(tabela([faixa(null, 10)]))).toHaveProperty(["faixas.0.fipe_de_centavos"]);
    expect(errosDe(tabela([faixa(10, 9)]))).toHaveProperty(["faixas.0.fipe_ate_centavos"]);
    expect(errosDe(tabela([faixa(0, 1, { participacao_centavos: null })]))).toHaveProperty([
      "faixas.0.participacao",
    ]);
    const percentual = { participacao_tipo: "percentual" as const, participacao_bps: 10_001 };
    expect(errosDe(tabela([faixa(0, 1, percentual)]))).toHaveProperty([
      "faixas.0.participacao_bps",
    ]);
    expect(errosDe(tabela([faixa(0, 1, { mensalidades: { principal: -1 } })]))).toHaveProperty([
      "faixas.0.mensalidades.principal",
    ]);
    expect(errosDe(tabela([faixa(0, 1)], { vigente_ate: "2026-12-15" }))).toHaveProperty([
      "vigente_ate",
    ]);
    expect(errosDe(tabela([faixa(0, 1)], { vigente_de: "2026-13-40" }))).toHaveProperty([
      "vigente_de",
    ]);
    expect(errosDe(tabela([]))).toHaveProperty(["faixas"]);
  });

  it("guarda só a participação do tipo escolhido e tira mensalidade vazia", () => {
    const { dados } = conferir(
      esquemaTabela,
      tabela([
        faixa(0, 1, {
          participacao_tipo: "percentual",
          participacao_centavos: 5,
          participacao_bps: 700,
          mensalidades: { principal: 1, essencial: null },
        }),
      ]),
    );
    expect(dados?.vigente_ate).toBeNull();
    expect(dados?.faixas[0]).toMatchObject({
      participacao_centavos: null,
      participacao_bps: 700,
      mensalidades: { principal: 1 },
    });
    expect(dados?.faixas[0].mensalidades).not.toHaveProperty("essencial");
  });
});

describe("edição das faixas", () => {
  it("o início da faixa seguinte acompanha o fim, só se estava encostada", () => {
    const faixas = [faixa(0, 100), faixa(101, 200), faixa(101, 300, { categoria_id: "moto" })];
    expect(mudarFim(faixas, 0, 150).map((f) => f.fipe_de_centavos)).toEqual([0, 151, 101]);
    expect(mudarFim(faixas, 0, null)[1].fipe_de_centavos).toBe(101);
    expect(mudarFim([faixa(0, 100), faixa(120, 200)], 0, 110)[1].fipe_de_centavos).toBe(120);
  });

  it("faixa nova continua da última da categoria", () => {
    const faixas = [faixa(101, 200, { participacao_centavos: 7 }), faixa(0, 100)];
    expect(proximaFaixa(faixas, "carro")).toMatchObject({
      fipe_de_centavos: 201,
      fipe_ate_centavos: null,
      participacao_centavos: 7,
      mensalidades: {},
    });
    expect(proximaFaixa(faixas, "moto").fipe_de_centavos).toBe(0);
  });

  it("avisa de vão e de faixa sem preço, sem impedir", () => {
    const faixas = [faixa(0, 100), faixa(102, 200), faixa(201, 300, { mensalidades: {} })];
    const avisos = avisosDasFaixas(faixas);
    expect(Object.keys(avisos)).toEqual(["1", "2"]);
    expect(avisos[1]).toContain("vão");
    expect(avisos[2]).toContain("Sem mensalidade");
    expect(errosDe(tabela(faixas))).toBeUndefined();
  });

  it("acha a categoria do primeiro erro", () => {
    const faixas = [faixa(0, 1), faixa(0, 1, { categoria_id: "moto" })];
    expect(categoriaComErro({ nome: "x", "faixas.1.fipe_de_centavos": "y" }, faixas)).toBe("moto");
    expect(categoriaComErro({ nome: "x" }, faixas)).toBeUndefined();
  });
});

it("situação da tabela segue a R4", () => {
  const t = (id: string, vigente_de: string, vigente_ate: string | null = null) => ({
    id,
    regional_id: "sul",
    vigente_de,
    vigente_ate,
  });
  const todas = [
    t("antiga", "2026-01-01", "2026-06-30"),
    t("velha", "2026-07-01"),
    t("atual", "2026-12-16"),
    t("futura", "2026-12-17"),
  ];
  expect(todas.map((x) => situacaoDaTabela(x, todas, "2026-12-16"))).toEqual([
    "encerrada",
    "substituida",
    "valendo",
    "futura",
  ]);
  // No último dia ainda vale.
  expect(situacaoDaTabela(todas[0], [todas[0]], "2026-06-30")).toBe("valendo");
});

it("dia seguinte vira o mês e o ano", () => {
  expect(diaSeguinte("2026-12-31")).toBe("2027-01-01");
  expect(diaSeguinte("2028-02-28")).toBe("2028-02-29");
});
