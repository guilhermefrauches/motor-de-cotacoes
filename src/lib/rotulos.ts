import type { TipoVeiculo } from "@/lib/motor";

export const TIPOS: Record<TipoVeiculo, string> = {
  carro: "Carro",
  moto: "Moto",
  caminhao: "Caminhão",
};

export type Etapa = "novo_lead" | "cotacao" | "em_negociacao" | "venda" | "perdida";

export const ETAPAS: Record<Etapa, string> = {
  novo_lead: "Novo lead",
  cotacao: "Cotação",
  em_negociacao: "Em negociação",
  venda: "Venda",
  perdida: "Perdida",
};

/** As que ainda podem virar venda. */
export const ETAPAS_ABERTAS: Etapa[] = ["novo_lead", "cotacao", "em_negociacao"];

export type MotivoDaPerda =
  "preco" | "concorrente" | "sem_resposta" | "desistiu" | "sem_cobertura" | "outro";

export const MOTIVOS_DA_PERDA: Record<MotivoDaPerda, string> = {
  preco: "Achou caro",
  concorrente: "Fechou com concorrente",
  sem_resposta: "Parou de responder",
  desistiu: "Desistiu de contratar",
  sem_cobertura: "Veículo sem cobertura",
  outro: "Outro motivo",
};
