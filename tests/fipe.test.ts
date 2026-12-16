import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anoDoCodigo, buscarPreco, ErroFipe, lerPreco, listarAnos, listarMarcas } from "@/lib/fipe";

const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });

describe("FIPE", () => {
  const busca = vi.fn<typeof fetch>();
  const guardado = new Map<string, string>();

  beforeEach(() => {
    guardado.clear();
    busca.mockReset();
    vi.stubGlobal("fetch", busca);
    vi.stubGlobal("localStorage", {
      getItem: (c: string) => guardado.get(c) ?? null,
      setItem: (c: string, v: string) => void guardado.set(c, v),
      removeItem: (c: string) => void guardado.delete(c),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("lê o preço em centavos", async () => {
    busca.mockResolvedValue(
      resposta({ price: "R$ 82.569,00", modelYear: 2022, referenceMonth: "dezembro de 2026 " }),
    );
    expect(await buscarPreco("carro", "59", "5940", "2022-5")).toEqual({
      valor_centavos: 8256900,
      ano_modelo: 2022,
      referencia: "dezembro de 2026",
    });
    expect(String(busca.mock.calls[0][0])).toMatch(/\/cars\/brands\/59\/models\/5940\/years\/2022-5$/);
  });

  it("mostra zero km no lugar de 32000", async () => {
    busca.mockResolvedValue(resposta([{ code: "32000-5", name: "32000 Flex" }]));
    expect(await listarAnos("carro", "59", "5940")).toEqual([
      { code: "32000-5", name: "Zero km Flex" },
    ]);
    expect(anoDoCodigo("32000-5")).toBe(32000);
  });

  it("guarda por um dia e depois busca de novo", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T12:00:00Z") });
    busca.mockImplementation(async () => resposta([{ code: "59", name: "VW - VolksWagen" }]));
    await listarMarcas("carro");
    await listarMarcas("carro");
    expect(busca).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2026-12-16T12:00:01Z"));
    await listarMarcas("carro");
    expect(busca).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["limite de uso", () => Promise.resolve(resposta({ error: "limite" }, 429))],
    ["sem internet", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["lista vazia", () => Promise.resolve(resposta([]))],
    ["formato inesperado", () => Promise.resolve(resposta({ error: "x" }))],
  ])("vira ErroFipe e não guarda: %s", async (_, fazer) => {
    busca.mockImplementation(fazer);
    await expect(listarMarcas("moto")).rejects.toBeInstanceOf(ErroFipe);
    expect(guardado.size).toBe(0);
  });

  it("recusa preço ilegível ou zerado", () => {
    expect(lerPreco({ price: "R$ 0,00", modelYear: 2022 })).toBeNull();
    expect(lerPreco({ price: "indisponível", modelYear: 2022 })).toBeNull();
    expect(lerPreco(null)).toBeNull();
  });
});
