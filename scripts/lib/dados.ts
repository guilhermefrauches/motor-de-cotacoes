import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Linhas } from "@/lib/catalogo";
import type { Catalogo, Entrada, Resultado, TipoVeiculo } from "@/lib/motor";
import { normalizar } from "@/lib/motor/normalizar";

export interface Dados extends Catalogo {
  casos_de_conferencia: {
    casos: { id: string; titulo: string; entrada: Entrada; esperado: Resultado }[];
  };
}

export function lerDados(): Dados {
  return JSON.parse(readFileSync("docs/dados.json", "utf8")) as Dados;
}

/** Converte o dados.json nas linhas de cada tabela do banco. */
export function paraLinhas(dados: Catalogo): Linhas {
  const faixas = dados.tabelas.flatMap((t) =>
    t.faixas.map((faixa) => ({ id: randomUUID() as string, tabela: t.id, faixa })),
  );
  const composicoes = dados.planos.flatMap((p) =>
    Object.entries(p.composicao).flatMap(([regional, composicao]) =>
      composicao ? [{ plano_id: p.id, regional_id: regional, composicao }] : [],
    ),
  );

  return {
    regionais: dados.regionais.map(({ id, nome }) => ({ id, nome })),
    regional_ufs: dados.regionais.flatMap((r) =>
      r.ufs.map((uf) => ({ uf: uf.toUpperCase(), regional_id: r.id })),
    ),
    bases: dados.bases.map(({ id, nome, publico }) => ({ id, nome, publico })),
    base_regionais: dados.bases.flatMap((b) =>
      b.regionais.map((regional_id) => ({ base_id: b.id, regional_id })),
    ),
    categorias: dados.categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      tipo_veiculo: c.tipo_veiculo as TipoVeiculo,
      desempate: c.desempate,
    })),
    servicos: dados.servicos.map(({ id, nome, tipo, descricao }) => ({
      id,
      nome,
      tipo,
      descricao: descricao ?? null,
    })),
    adicionais: dados.adicionais.map(({ id, nome, preco_centavos }) => ({
      id,
      nome,
      preco_centavos,
    })),
    adicional_conflitos: paresDeConflito(dados),
    planos: dados.planos.map((p) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      tipo_veiculo: p.tipo_veiculo as TipoVeiculo,
      ordem: p.ordem,
    })),
    plano_regionais: dados.planos.flatMap((p) =>
      p.regionais.map((regional_id) => ({ plano_id: p.id, regional_id })),
    ),
    plano_servicos: composicoes.flatMap(({ plano_id, regional_id, composicao }) =>
      composicao.servicos.map((s, posicao) => ({
        plano_id,
        regional_id,
        servico_id: s.servico,
        detalhe: s.detalhe ?? null,
        posicao,
      })),
    ),
    plano_adicionais: composicoes.flatMap(({ plano_id, regional_id, composicao }) =>
      composicao.adicionais.map((a, posicao) => ({
        plano_id,
        regional_id,
        adicional_id: a.adicional,
        preco_centavos: a.preco_centavos,
        posicao,
      })),
    ),
    listas_veiculos: Object.keys(dados.listas_de_veiculos).map((id) => ({ id })),
    lista_marcas: Object.entries(dados.listas_de_veiculos).flatMap(([lista_id, lista]) =>
      Object.entries(lista ?? {}).flatMap(([categoria_id, marcas]) =>
        (marcas ?? []).map((m) => ({
          id: randomUUID() as string,
          lista_id,
          categoria_id,
          marca: m.marca,
          marca_normalizada: normalizar(m.marca),
          ano_minimo: m.ano_minimo,
          familias: m.familias,
          versoes: m.versoes,
        })),
      ),
    ),
    tabelas_preco: dados.tabelas.map((t) => ({
      id: t.id,
      regional_id: t.regional,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_id: t.lista_de_veiculos,
    })),
    faixas: faixas.map(({ id, tabela, faixa: f }) => ({
      id,
      tabela_id: tabela,
      categoria_id: f.categoria,
      fipe_de_centavos: f.fipe_de_centavos,
      fipe_ate_centavos: f.fipe_ate_centavos,
      adesao_centavos: f.adesao_centavos,
      participacao_tipo: f.participacao.tipo,
      participacao_centavos: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
      participacao_bps: f.participacao.tipo === "percentual" ? f.participacao.bps : null,
      cobra_rastreador: f.cobra_rastreador,
    })),
    faixa_mensalidades: faixas.flatMap(({ id, faixa }) =>
      Object.entries(faixa.mensalidades).flatMap(([plano_id, mensalidade_centavos]) =>
        mensalidade_centavos == null ? [] : [{ faixa_id: id, plano_id, mensalidade_centavos }],
      ),
    ),
  };
}

/** Cada par uma vez só, em ordem, mesmo que esteja cadastrado nos dois adicionais. */
function paresDeConflito(dados: Catalogo): Linhas["adicional_conflitos"] {
  const pares = new Map<string, Linhas["adicional_conflitos"][number]>();
  for (const a of dados.adicionais) {
    for (const outro of a.conflita_com) {
      const [adicional_a, adicional_b] = [a.id, outro].sort();
      pares.set(`${adicional_a}|${adicional_b}`, { adicional_a, adicional_b });
    }
  }
  return [...pares.values()];
}
