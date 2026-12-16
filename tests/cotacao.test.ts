import { describe, expect, it } from "vitest";
import { recortarCatalogo } from "@/lib/catalogo";
import { alternarAdicional } from "@/lib/cotacao/escolhas";
import { explicar } from "@/lib/cotacao/explicar";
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
