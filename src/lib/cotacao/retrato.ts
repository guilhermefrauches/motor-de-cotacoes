import type {
  AdicionalOferecido,
  Catalogo,
  MotivoForaDaTabela,
  ParticipacaoCotada,
  ResultadoDetalhado,
  ResultadoErro,
  TipoVeiculo,
} from "@/lib/motor";
import type { Negociacao } from "@/lib/negociacoes";

interface Nomeado {
  id: string;
  nome: string;
}

export interface PlanoNoRetrato {
  id: string;
  nome: string;
  descricao: string;
  escolhido: boolean;
  servicos: string[];
  adicionais: AdicionalOferecido[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  cupom_pct: number | null;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

/**
 * O documento da R26. Guarda nomes e textos, não só códigos: se a configuração mudar, a cotação
 * continua dizendo o que foi combinado. `numero` e `criada_em` entram no banco, ao gravar.
 */
export interface Retrato {
  data: string;
  cotado_por: Nomeado;
  cliente: { nome: string; celular: string; email: string | null };
  veiculo: {
    tipo: TipoVeiculo;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
    placa: string | null;
    uf: string | null;
    valor_fipe_centavos: number;
  };
  base: Nomeado;
  regional: Nomeado;
  tabela: Nomeado;
  categoria: Nomeado | null;
  status: "ok" | "fora_da_tabela";
  motivo: MotivoForaDaTabela | null;
  teto_centavos: number | null;
  cobre_desde: number | null;
  faixa: { de_centavos: number; ate_centavos: number } | null;
  participacao: ParticipacaoCotada | null;
  cobra_rastreador: boolean;
  adesao_original_centavos: number | null;
  adesao_final_centavos: number | null;
  valida_ate: string | null;
  planos: PlanoNoRetrato[];
}

export function montarRetrato({
  negociacao: n,
  data,
  cupom_pct,
  resultado: r,
  catalogo,
  cotadoPor,
}: {
  negociacao: Negociacao;
  data: string;
  cupom_pct: number | null;
  resultado: Exclude<ResultadoDetalhado, ResultadoErro>;
  catalogo: Catalogo;
  cotadoPor: Nomeado;
}): Retrato {
  const nomear = (lista: Nomeado[], id: string): Nomeado => ({
    id,
    nome: lista.find((x) => x.id === id)?.nome ?? id,
  });
  const ok = r.status === "ok" ? r : null;
  const fora = r.status === "fora_da_tabela" ? r : null;
  const escolhido = ok?.planos.find((p) => p.selecionado);

  return {
    data,
    cotado_por: { id: cotadoPor.id, nome: cotadoPor.nome },
    cliente: { nome: n.cliente_nome, celular: n.cliente_celular, email: n.cliente_email },
    veiculo: {
      tipo: n.tipo,
      marca: n.marca,
      modelo: n.modelo,
      ano_modelo: n.ano_modelo,
      placa: n.placa,
      uf: n.uf,
      valor_fipe_centavos: n.valor_fipe_centavos,
    },
    base: nomear(catalogo.bases, n.base_id),
    regional: nomear(catalogo.regionais, r.regional),
    tabela: nomear(catalogo.tabelas, r.tabela),
    categoria: r.categoria === null ? null : nomear(catalogo.categorias, r.categoria),
    status: r.status,
    motivo: fora?.motivo ?? null,
    teto_centavos: fora?.teto_centavos ?? null,
    cobre_desde: fora?.cobre_desde ?? null,
    faixa: ok && { de_centavos: ok.faixa[0], ate_centavos: ok.faixa[1] },
    participacao: ok?.participacao ?? null,
    cobra_rastreador: ok?.cobra_rastreador ?? false,
    adesao_original_centavos: escolhido?.adesao_original_centavos ?? null,
    adesao_final_centavos: ok?.adesao_final_centavos ?? null,
    valida_ate: ok?.valida_ate ?? null,
    planos: (ok?.planos ?? []).map((p) => ({
      id: p.plano,
      nome: p.nome,
      descricao: p.descricao,
      escolhido: p.selecionado,
      servicos: p.servicos,
      adicionais: p.adicionais,
      mensalidade_original_centavos: p.mensalidade_original_centavos,
      adicionais_centavos: p.adicionais_centavos,
      cupom_pct,
      mensalidade_final_centavos: p.mensalidade_final_centavos,
      adesao_original_centavos: p.adesao_original_centavos,
      adesao_final_centavos: p.adesao_final_centavos,
    })),
  };
}
