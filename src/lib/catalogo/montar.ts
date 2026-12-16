import type { Catalogo, Composicao, Faixa, ListaDeVeiculos, ParticipacaoFaixa } from "@/lib/motor";
import type { Linhas } from "./linhas";

/** Junta as linhas do banco no formato que o motor usa. Função pura. */
export function montarCatalogo(linhas: Linhas): Catalogo {
  const ufs = agrupar(linhas.regional_ufs, (l) => l.regional_id);
  const regionaisDaBase = agrupar(linhas.base_regionais, (l) => l.base_id);
  const regionaisDoPlano = agrupar(linhas.plano_regionais, (l) => l.plano_id);
  const faixasDaTabela = agrupar(linhas.faixas, (l) => l.tabela_id);
  const mensalidadesDaFaixa = agrupar(linhas.faixa_mensalidades, (l) => l.faixa_id);

  return {
    regionais: linhas.regionais.map((r) => ({
      id: r.id,
      nome: r.nome,
      ufs: (ufs.get(r.id) ?? []).map((l) => l.uf),
    })),
    bases: linhas.bases.map((b) => ({
      ...b,
      regionais: (regionaisDaBase.get(b.id) ?? []).map((l) => l.regional_id),
    })),
    categorias: linhas.categorias,
    servicos: linhas.servicos.map(({ descricao, ...s }) => (descricao ? { ...s, descricao } : s)),
    adicionais: linhas.adicionais.map((a) => ({
      ...a,
      // O banco guarda cada par uma vez; o catálogo mostra nos dois adicionais.
      conflita_com: linhas.adicional_conflitos.flatMap((c) =>
        c.adicional_a === a.id ? [c.adicional_b] : c.adicional_b === a.id ? [c.adicional_a] : [],
      ),
    })),
    planos: linhas.planos.map((p) => ({
      ...p,
      regionais: (regionaisDoPlano.get(p.id) ?? []).map((l) => l.regional_id),
      composicao: montarComposicao(p.id, linhas),
    })),
    tabelas: linhas.tabelas_preco.map((t) => {
      const faixas = (faixasDaTabela.get(t.id) ?? [])
        .map(
          (f): Faixa => ({
            categoria: f.categoria_id,
            fipe_de_centavos: f.fipe_de_centavos,
            fipe_ate_centavos: f.fipe_ate_centavos,
            adesao_centavos: f.adesao_centavos,
            participacao: montarParticipacao(f),
            cobra_rastreador: f.cobra_rastreador,
            mensalidades: Object.fromEntries(
              (mensalidadesDaFaixa.get(f.id) ?? []).map((m) => [m.plano_id, m.mensalidade_centavos]),
            ),
          }),
        )
        .sort((a, b) => a.fipe_de_centavos - b.fipe_de_centavos);

      return {
        id: t.id,
        regional: t.regional_id,
        nome: t.nome,
        vigente_de: t.vigente_de,
        vigente_ate: t.vigente_ate,
        adesao_padrao_centavos: t.adesao_padrao_centavos,
        lista_de_veiculos: t.lista_id,
        teto_centavos: calcularTetos(faixas),
        faixas,
      };
    }),
    listas_de_veiculos: montarListas(linhas),
  };
}

function agrupar<T>(itens: T[], chave: (item: T) => string): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const item of itens) {
    const grupo = grupos.get(chave(item));
    if (grupo) grupo.push(item);
    else grupos.set(chave(item), [item]);
  }
  return grupos;
}

function montarComposicao(planoId: string, linhas: Linhas): Partial<Record<string, Composicao>> {
  const composicao: Partial<Record<string, Composicao>> = {};
  const da = (regional: string) => (composicao[regional] ??= { servicos: [], adicionais: [] });
  const porPosicao = (a: { posicao: number }, b: { posicao: number }) => a.posicao - b.posicao;

  for (const s of linhas.plano_servicos.filter((l) => l.plano_id === planoId).sort(porPosicao)) {
    da(s.regional_id).servicos.push(
      s.detalhe ? { servico: s.servico_id, detalhe: s.detalhe } : { servico: s.servico_id },
    );
  }
  for (const a of linhas.plano_adicionais.filter((l) => l.plano_id === planoId).sort(porPosicao)) {
    da(a.regional_id).adicionais.push({
      adicional: a.adicional_id,
      preco_centavos: a.preco_centavos,
    });
  }
  return composicao;
}

function montarParticipacao(f: Linhas["faixas"][number]): ParticipacaoFaixa {
  // O check faixas_participacao do banco garante o campo certo para cada tipo.
  return f.participacao_tipo === "fixa"
    ? { tipo: "fixa", centavos: f.participacao_centavos as number }
    : { tipo: "percentual", bps: f.participacao_bps as number };
}

function calcularTetos(faixas: Faixa[]): Partial<Record<string, number>> {
  const tetos: Partial<Record<string, number>> = {};
  for (const f of faixas) {
    tetos[f.categoria] = Math.max(tetos[f.categoria] ?? 0, f.fipe_ate_centavos);
  }
  return tetos;
}

function montarListas(linhas: Linhas): Partial<Record<string, ListaDeVeiculos>> {
  const listas: Partial<Record<string, ListaDeVeiculos>> = {};
  for (const { id } of linhas.listas_veiculos) listas[id] = {};
  for (const m of linhas.lista_marcas) {
    const lista = (listas[m.lista_id] ??= {});
    (lista[m.categoria_id] ??= []).push({
      marca: m.marca,
      ano_minimo: m.ano_minimo,
      familias: m.familias,
      versoes: m.versoes,
    });
  }
  return listas;
}
