import { expect, it } from "vitest";
import { verificarRls } from "../scripts/lib/rls";
import { criarBancoEmMemoria } from "./apoio/banco-em-memoria";

it("cada perfil só alcança o que pode, em cada tabela e função", { timeout: 60_000 }, async () => {
  const { banco } = await criarBancoEmMemoria();
  const celulas = await verificarRls(banco);
  expect(celulas.length).toBeGreaterThan(30);
  expect(celulas.filter((c) => c.falhas.length > 0)).toEqual([]);
});
