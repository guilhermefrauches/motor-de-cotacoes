import { beforeAll, describe, expect, it } from "vitest";
import { carregarCatalogo, montarCatalogo } from "@/lib/catalogo";
import { cotar, type Catalogo } from "@/lib/motor";
import { lerDados, paraLinhas } from "../scripts/lib/dados";
import { type BancoEmMemoria, criarBancoEmMemoria } from "./apoio/banco-em-memoria";

const { casos_de_conferencia, ...dados } = lerDados();
const { casos } = casos_de_conferencia;
const linhas = paraLinhas(dados);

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

describe("carregarCatalogo, no Postgres com as migrations e o RLS", () => {
  let b: BancoEmMemoria;
  beforeAll(async () => {
    b = await criarBancoEmMemoria();
  }, 60_000);

  it.each(casos)("$id bate com o catálogo lido do banco", async ({ entrada, esperado }) => {
    const catalogo = await b.como("vendedor", () =>
      carregarCatalogo(b.supabase, { marca: entrada.marca }),
    );
    expect(cotar(entrada, catalogo)).toEqual(esperado);
  });

  it("das listas de veículos, lê só a marca pedida", async () => {
    const catalogo = await b.como("vendedor", () =>
      carregarCatalogo(b.supabase, { marca: "vw - volkswagen" }),
    );
    const marcas = Object.values(catalogo.listas_de_veiculos).flatMap((lista) =>
      Object.values(lista ?? {}).flatMap((itens) => (itens ?? []).map((m) => m.marca)),
    );
    expect(new Set(marcas)).toEqual(new Set(["VW - VOLKSWAGEN"]));
  });

  it("quem não entrou não lê o catálogo", async () => {
    await expect(
      b.como("anônimo", () => carregarCatalogo(b.supabase, { marca: "Fiat" })),
    ).rejects.toThrow("Falha ao ler o catálogo");
  });
});
