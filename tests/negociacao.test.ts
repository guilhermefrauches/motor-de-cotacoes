import { describe, expect, it } from "vitest";
import { conferirNegociacao } from "@/lib/negociacao";

const valida = {
  cliente_nome: "  Maria Souza ",
  cliente_celular: "(11) 98765-4321",
  cliente_email: "",
  tipo: "carro",
  marca: "VW - VolksWagen",
  modelo: "Gol 1.0",
  ano_modelo: 2022,
  valor_fipe_centavos: 8256900,
  uf: "sp",
  placa: "abc-1d23",
  base_id: "",
};

describe("conferir a negociação", () => {
  it("limpa os campos e troca vazio por nulo", () => {
    expect(conferirNegociacao(valida).linha).toEqual({
      cliente_nome: "Maria Souza",
      cliente_celular: "11987654321",
      cliente_email: null,
      tipo: "carro",
      marca: "VW - VolksWagen",
      modelo: "Gol 1.0",
      ano_modelo: 2022,
      valor_fipe_centavos: 8256900,
      uf: "SP",
      placa: "ABC1D23",
    });
  });

  it("não repassa campos que o formulário não tem", () => {
    const { linha } = conferirNegociacao({ ...valida, vendedor_id: "outro", etapa: "venda" });
    expect(linha).not.toHaveProperty("vendedor_id");
    expect(linha).not.toHaveProperty("etapa");
    expect(linha).not.toHaveProperty("base_id");
  });

  it("aceita zero km", () => {
    expect(conferirNegociacao({ ...valida, ano_modelo: 32000 }).erros).toBeUndefined();
  });

  it.each([
    ["cliente_nome", "   "],
    ["cliente_celular", "98765-4321"],
    ["cliente_email", "maria@"],
    ["tipo", "barco"],
    ["marca", ""],
    ["modelo", ""],
    ["ano_modelo", null],
    ["valor_fipe_centavos", null],
    ["valor_fipe_centavos", 0],
    ["valor_fipe_centavos", 10.5],
    ["uf", "São Paulo"],
    ["placa", "1234ABC"],
  ])("recusa %s = %j", (campo, valor) => {
    const { erros } = conferirNegociacao({ ...valida, [campo]: valor });
    expect(Object.keys(erros ?? {})).toEqual([campo]);
  });

  it("explica tudo o que falta, em português", () => {
    const { erros } = conferirNegociacao({});
    expect(erros?.cliente_nome).toBe("Escreva o nome do cliente");
    expect(erros?.modelo).toBe("Escolha o modelo");
    expect(JSON.stringify(conferirNegociacao(null))).toContain("erros");
  });
});
