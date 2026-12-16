import { describe, expect, it } from "vitest";
import { conferir, esquemaUsuario, esquemaUsuarioNovo } from "@/lib/configuracao/regras";

const VENDEDOR = {
  nome: " Ana ",
  papel: "vendedor" as const,
  base_id: "matriz",
  whatsapp: "(11) 98765-4321",
  ativo: true,
};

describe("cadastro de usuário", () => {
  it("guarda o WhatsApp só com dígitos e o nome sem espaços", () => {
    expect(conferir(esquemaUsuario, VENDEDOR).dados).toEqual({
      nome: "Ana",
      papel: "vendedor",
      base_id: "matriz",
      whatsapp: "11987654321",
      ativo: true,
    });
  });

  it("exige base do vendedor, mas não do administrador", () => {
    expect(conferir(esquemaUsuario, { ...VENDEDOR, base_id: "" }).erros).toEqual({
      base_id: "Todo vendedor precisa de uma base",
    });
    const admin = { ...VENDEDOR, papel: "admin", base_id: "", whatsapp: "" };
    expect(conferir(esquemaUsuario, admin).dados).toMatchObject({ base_id: null, whatsapp: null });
  });

  it.each(["123", "(00) 98765-4321"])("recusa o WhatsApp %s", (whatsapp) => {
    expect(conferir(esquemaUsuario, { ...VENDEDOR, whatsapp }).erros).toHaveProperty("whatsapp");
  });

  it("confere o e-mail e grava em minúsculas, para não criar a mesma pessoa duas vezes", () => {
    const novo = { ...VENDEDOR, email: " Ana@Example.com " };
    expect(conferir(esquemaUsuarioNovo, novo).dados?.email).toBe("ana@example.com");
    expect(conferir(esquemaUsuarioNovo, { ...novo, email: "ana@" }).erros).toEqual({
      email: "Escreva um e-mail válido",
    });
  });

  it("não deixa passar campos a mais, como o id de outra pessoa", () => {
    const { dados } = conferir(esquemaUsuario, { ...VENDEDOR, id: "outro" });
    expect(dados).not.toHaveProperty("id");
  });
});
