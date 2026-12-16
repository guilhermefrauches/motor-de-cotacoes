import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { carregarCatalogo, montarCatalogo, type Linhas, type NomeTabela } from "@/lib/catalogo";
import { cotar, type Catalogo } from "@/lib/motor";
import { lerDados, paraLinhas } from "../scripts/lib/dados";

const { casos_de_conferencia, ...dados } = lerDados();
const { casos } = casos_de_conferencia;
const linhas = paraLinhas(dados);

/**
 * Imita a leitura do Supabase, inclusive o corte silencioso de respostas grandes.
 * Devolve as linhas em ordem trocada para provar que o adaptador não depende dela.
 */
function bancoFalso(tabelas: Linhas, { limite }: { limite: number }) {
  const lidas: Partial<Record<NomeTabela, number>> = {};
  const supabase = {
    from(tabela: NomeTabela) {
      let resultado = [...tabelas[tabela]].reverse() as Record<string, unknown>[];
      const consulta = {
        select: () => consulta,
        match(filtro: Record<string, unknown>) {
          resultado = resultado.filter((l) =>
            Object.entries(filtro).every(([coluna, valor]) => l[coluna] === valor),
          );
          return consulta;
        },
        order: () => consulta,
        async range(de: number, ate: number) {
          const data = resultado.slice(de, Math.min(ate + 1, de + limite));
          lidas[tabela] = (lidas[tabela] ?? 0) + data.length;
          return { data, count: resultado.length, error: null };
        },
      };
      return consulta;
    },
  };
  return { supabase: supabase as unknown as SupabaseClient, lidas };
}

describe("montarCatalogo", () => {
  it("reconstrói o dados.json inteiro a partir das linhas do banco", () => {
    const porInicio = (c: Catalogo) => ({
      ...c,
      tabelas: c.tabelas.map((t) => ({
        ...t,
        faixas: [...t.faixas].sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos),
      })),
    });
    const original = porInicio(dados);
    const montado = montarCatalogo(linhas);
    expect(montado.regionais).toEqual(original.regionais);
    expect(montado.bases).toEqual(original.bases);
    expect(montado.categorias).toEqual(original.categorias);
    expect(montado.servicos).toEqual(original.servicos);
    expect(montado.adicionais).toEqual(original.adicionais);
    expect(montado.planos).toEqual(original.planos);
    expect(montado.tabelas).toEqual(original.tabelas);
    expect(montado.listas_de_veiculos).toEqual(original.listas_de_veiculos);
  });

  it("conflito cadastrado em um só adicional aparece nos dois", () => {
    const comConflito = structuredClone(dados.adicionais);
    comConflito[1].conflita_com = [comConflito[0].id];
    const novas = paraLinhas({ ...dados, adicionais: comConflito });
    expect(novas.adicional_conflitos).toHaveLength(1);

    const { adicionais } = montarCatalogo(novas);
    expect(adicionais[0].conflita_com).toEqual([adicionais[1].id]);
    expect(adicionais[1].conflita_com).toEqual([adicionais[0].id]);
  });
});

describe("carregarCatalogo", () => {
  it.each(casos)("$id bate com leitura cortada em 100 linhas", async ({ entrada, esperado }) => {
    const { supabase, lidas } = bancoFalso(linhas, { limite: 100 });
    const catalogo = await carregarCatalogo(supabase, { marca: entrada.marca });
    expect(cotar(entrada, catalogo)).toEqual(esperado);
    expect(lidas.faixa_mensalidades).toBe(linhas.faixa_mensalidades.length);
  });

  it("das listas de veículos, lê só a marca pedida", async () => {
    const { supabase } = bancoFalso(linhas, { limite: 1000 });
    const catalogo = await carregarCatalogo(supabase, { marca: "vw - volkswagen" });
    const marcas = Object.values(catalogo.listas_de_veiculos).flatMap((lista) =>
      Object.values(lista ?? {}).flatMap((itens) => (itens ?? []).map((m) => m.marca)),
    );
    expect(new Set(marcas)).toEqual(new Set(["VW - VOLKSWAGEN"]));
  });

  it("falha em vez de cotar com leitura incompleta", async () => {
    const { supabase } = bancoFalso(linhas, { limite: 0 });
    await expect(carregarCatalogo(supabase, { marca: "Fiat" })).rejects.toThrow("incompleta");
  });
});
