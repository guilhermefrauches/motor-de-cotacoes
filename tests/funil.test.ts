import { describe, expect, it } from "vitest";
import { conferirMovimento, lerEtapa, lerFiltros } from "@/lib/funil";

describe("mover de etapa", () => {
  it("fora de Perdida, o motivo é sempre apagado", () => {
    expect(conferirMovimento({ etapa: "venda", motivo: "preco", detalhe: "x" })).toEqual({
      linha: { etapa: "venda", motivo_perda: null, perda_detalhe: null },
    });
  });

  it("Perdida exige motivo, e Outro exige a explicação", () => {
    expect(conferirMovimento({ etapa: "perdida" }).erro).toContain("motivo");
    expect(conferirMovimento({ etapa: "perdida", motivo: null }).erro).toContain("motivo");
    expect(conferirMovimento({ etapa: "perdida", motivo: "outro", detalhe: "  " }).erro).toContain(
      "qual foi",
    );
    expect(conferirMovimento({ etapa: "perdida", motivo: "outro", detalhe: " Mudou " })).toEqual({
      linha: { etapa: "perdida", motivo_perda: "outro", perda_detalhe: "Mudou" },
    });
    expect(conferirMovimento({ etapa: "perdida", motivo: "preco", detalhe: "" })).toEqual({
      linha: { etapa: "perdida", motivo_perda: "preco", perda_detalhe: null },
    });
  });

  it("recusa o que não tem o formato da tela", () => {
    for (const ruim of [
      null,
      {},
      { etapa: "ganha" },
      { etapa: "perdida", motivo: "inventado" },
      { etapa: "perdida", motivo: "outro", detalhe: "x".repeat(201) },
    ]) {
      expect(conferirMovimento(ruim).linha).toBeUndefined();
    }
  });
});

it("filtros do endereço: o que não serve é ignorado", () => {
  const vendedor = "7b0c6a52-3a0e-4c57-9d6b-1f6a3f1f2a10";
  expect(lerFiltros({ busca: " Maria ", periodo: "30", vendedor })).toEqual({
    busca: "Maria",
    periodo: "30",
    vendedor,
  });
  expect(lerFiltros({ busca: ["a", "b"], periodo: "31", vendedor: "1 or 1=1" })).toEqual({
    busca: "",
    periodo: "",
    vendedor: "",
  });
});

it("etapa do endereço: a desconhecida abre em Novo lead", () => {
  expect(lerEtapa("venda")).toBe("venda");
  for (const valor of [undefined, "toString", "", ["venda"]]) {
    expect(lerEtapa(valor)).toBe("novo_lead");
  }
});
