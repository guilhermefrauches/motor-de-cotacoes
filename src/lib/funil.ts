import { z } from "zod";
import { ETAPAS, type Etapa, MOTIVOS_DA_PERDA, type MotivoDaPerda } from "./rotulos";

/** Para onde a negociação vai. O motivo só existe em Perdida. */
export interface Movimento {
  etapa: Etapa;
  motivo?: MotivoDaPerda | null;
  detalhe?: string;
}

export const DETALHE_MAXIMO = 200;

const esquema = z.object({
  etapa: z.enum(Object.keys(ETAPAS) as Etapa[]),
  motivo: z.enum(Object.keys(MOTIVOS_DA_PERDA) as MotivoDaPerda[]).nullish(),
  detalhe: z.string().trim().max(DETALHE_MAXIMO).optional(),
});

/** Vira as colunas do banco, que tem a mesma regra. Sair de Perdida apaga o motivo. */
export function conferirMovimento(movimento: unknown) {
  const { data } = esquema.safeParse(movimento);
  if (!data) return { erro: "Escolha a etapa e tente de novo." };
  const { etapa, motivo, detalhe } = data;
  if (etapa !== "perdida") return { linha: { etapa, motivo_perda: null, perda_detalhe: null } };
  if (!motivo) return { erro: "Escolha o motivo da perda." };
  if (motivo === "outro" && !detalhe) return { erro: "Escreva qual foi o motivo." };
  return { linha: { etapa, motivo_perda: motivo, perda_detalhe: detalhe || null } };
}

export const PERIODOS = { "7": "Últimos 7 dias", "30": "Últimos 30 dias", "90": "Últimos 90 dias" };

export interface FiltrosDoFunil {
  busca: string;
  /** Dias, ou vazio para todo o período. */
  periodo: "" | keyof typeof PERIODOS;
  vendedor: string;
}

/** Vem dos números do Início. No celular, o funil abre direto nessa etapa. */
export function lerEtapa(valor: unknown): Etapa {
  return typeof valor === "string" && Object.hasOwn(ETAPAS, valor) ? (valor as Etapa) : "novo_lead";
}

/** O endereço pode vir com qualquer coisa: o que não servir é ignorado. */
export function lerFiltros(busca: Record<string, string | string[] | undefined>): FiltrosDoFunil {
  const texto = (nome: string) => {
    const valor = busca[nome];
    return typeof valor === "string" ? valor.trim().slice(0, 100) : "";
  };
  const periodo = texto("periodo");
  const vendedor = texto("vendedor");
  return {
    busca: texto("busca"),
    periodo: periodo in PERIODOS ? (periodo as keyof typeof PERIODOS) : "",
    vendedor: z.uuid().safeParse(vendedor).success ? vendedor : "",
  };
}
