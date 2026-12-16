import { describe, expect, it } from "vitest";
import { filtrar } from "@/lib/filtrar";
import {
  formatarAno,
  formatarCelular,
  formatarData,
  formatarDataHora,
  formatarDiaPorExtenso,
  formatarDinheiro,
  formatarPlaca,
  formatarValor,
  hojeEmSaoPaulo,
  inicioDoDiaEmSaoPaulo,
  lerDinheiro,
  limparCelular,
} from "@/lib/formato";

describe("dinheiro", () => {
  it.each([
    ["82569", 8256900],
    ["82.569", 8256900],
    ["82.569,00", 8256900],
    ["R$ 82.569,00", 8256900],
    ["R$\u00a01.234.567,8", 123456780],
    ["82569.50", 8256950],
    ["0,07", 7],
    ["0", 0],
  ])("lê %s", (texto, centavos) => expect(lerDinheiro(texto)).toBe(centavos));

  it.each(["", "abc", "-10", "1,234", "82.56.9", "1e5", "10,5,5"])("recusa %j", (texto) =>
    expect(lerDinheiro(texto)).toBeNull(),
  );

  it("escreve e lê de volta o mesmo valor", () => {
    for (const c of [0, 1, 99, 100, 24999, 8256900, 16736800]) {
      expect(lerDinheiro(formatarDinheiro(c))).toBe(c);
      expect(lerDinheiro(formatarValor(c))).toBe(c);
    }
  });
});

describe("datas", () => {
  it("o dia começa à meia-noite de Brasília, e não à de Londres", () => {
    expect(inicioDoDiaEmSaoPaulo("2026-12-16")).toBe("2026-12-16T03:00:00.000Z");
    // 23h30 no Brasil já é dia 17 em UTC.
    const noite = new Date("2026-12-17T02:30:00Z");
    expect(inicioDoDiaEmSaoPaulo(hojeEmSaoPaulo(noite)) <= noite.toISOString()).toBe(true);
    expect(formatarDiaPorExtenso(noite)).toBe("Quarta-feira, 16 de dezembro");
  });


  it("não muda o dia por causa do fuso", () => {
    expect(formatarData("2026-12-22")).toBe("22/12/2026");
    expect(hojeEmSaoPaulo(new Date("2026-12-16T01:30:00Z"))).toBe("2026-12-15");
    expect(hojeEmSaoPaulo(new Date("2026-12-16T03:00:00Z"))).toBe("2026-12-16");
    expect(formatarDataHora("2026-12-16T01:30:00Z")).toBe("15/12/2026 às 22:30");
  });
});

describe("celular, placa e ano", () => {
  it("formata o celular completo e pela metade", () => {
    expect(formatarCelular("11987654321")).toBe("(11) 98765-4321");
    expect(formatarCelular("1132654321")).toBe("(11) 3265-4321");
    expect(formatarCelular("+55 11 98765-4321")).toBe("(11) 98765-4321");
    expect(formatarCelular("119")).toBe("(11) 9");
    expect(formatarCelular("(11")).toBe("11");
    expect(limparCelular("55987654321")).toBe("55987654321"); // DDD 55, do Rio Grande do Sul
  });
  it("formata os dois tipos de placa", () => {
    expect(formatarPlaca("abc1234")).toBe("ABC-1234");
    expect(formatarPlaca("abc1d23")).toBe("ABC1D23");
  });
  it("mostra zero km no lugar do ano 32000", () => {
    expect(formatarAno(32000)).toBe("Zero km");
    expect(formatarAno(2022)).toBe("2022");
  });
});

describe("busca nas listas", () => {
  const modelos = ["Novo Polo 1.0", "Polo Track 1.0 Flex 12V", "Gol 1.0", "Citröen C3"].map(
    (nome) => ({ nome }),
  );
  const nomes = (texto: string) => filtrar(modelos, texto).visiveis.map((m) => m.nome);

  it("acha em qualquer ordem, e quem começa com a palavra vem antes", () => {
    expect(nomes("polo 1.0")).toEqual(["Polo Track 1.0 Flex 12V", "Novo Polo 1.0"]);
    expect(nomes("flex track")).toEqual(["Polo Track 1.0 Flex 12V"]);
    expect(nomes("citroen")).toEqual(["Citröen C3"]);
    expect(nomes("  ")).toHaveLength(4);
    expect(nomes("fusca")).toEqual([]);
  });
});
