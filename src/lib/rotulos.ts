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
