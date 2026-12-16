import { z } from "zod";
import type { Erros } from "./regras";

/** Regras da tabela de preços, iguais na tela e no servidor. O banco confere de novo. */

export interface FaixaEditada {
  categoria_id: string;
  fipe_de_centavos: number | null;
  fipe_ate_centavos: number | null;
  /** Vazia: vale a adesão padrão da tabela (R14). */
  adesao_centavos: number | null;
  participacao_tipo: "fixa" | "percentual";
  participacao_centavos: number | null;
  participacao_bps: number | null;
  cobra_rastreador: boolean;
  /** Por plano. Vazia: o plano não aparece nessa faixa (R12). */
  mensalidades: Record<string, number | null>;
}

export interface DadosDaTabela {
  /** A que a tela abriu, para não apagar o que outra pessoa salvou depois. */
  versao: number;
  regional_id: string;
  lista_id: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string;
  adesao_padrao_centavos: number | null;
  faixas: FaixaEditada[];
}

const MAXIMO = 2_000_000_000; // R$ 20 milhões: perto do limite do inteiro no banco.
const dinheiro = (falta: string) =>
  z.number(falta).int(falta).min(0, falta).max(MAXIMO, "Valor alto demais");

const dia = (falta: string) =>
  z
    .string(falta)
    .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), falta);

const esquemaFaixa = z
  .object({
    categoria_id: z.string().min(1),
    fipe_de_centavos: dinheiro("Informe o início"),
    fipe_ate_centavos: dinheiro("Informe o fim"),
    adesao_centavos: dinheiro("Confira a adesão").nullable(),
    participacao_tipo: z.enum(["fixa", "percentual"]),
    participacao_centavos: dinheiro("Informe a participação").nullable(),
    participacao_bps: z
      .number()
      .int("Confira o percentual")
      .min(0, "Confira o percentual")
      .max(10_000, "Use no máximo 100%")
      .nullable(),
    cobra_rastreador: z.boolean(),
    mensalidades: z.record(z.string(), dinheiro("Confira a mensalidade").nullable()),
  })
  .superRefine((f, contexto) => {
    if (f.fipe_ate_centavos < f.fipe_de_centavos) {
      contexto.addIssue({
        code: "custom",
        path: ["fipe_ate_centavos"],
        message: "O fim é menor que o início",
      });
    }
    const valor = f.participacao_tipo === "fixa" ? f.participacao_centavos : f.participacao_bps;
    if (valor === null) {
      contexto.addIssue({
        code: "custom",
        path: ["participacao"],
        message: "Informe a participação",
      });
    }
  })
  // Fica só o valor do tipo escolhido, como o banco exige.
  .transform((f) => ({
    ...f,
    participacao_centavos: f.participacao_tipo === "fixa" ? f.participacao_centavos : null,
    participacao_bps: f.participacao_tipo === "percentual" ? f.participacao_bps : null,
    mensalidades: Object.fromEntries(
      Object.entries(f.mensalidades).filter(([, centavos]) => centavos !== null),
    ),
  }));

export const esquemaTabela = z
  .object({
    versao: z.number().int(),
    regional_id: z.string().min(1, "Escolha a regional"),
    lista_id: z.string().min(1, "Escolha a lista de veículos"),
    nome: z
      .string("Escreva o nome")
      .trim()
      .min(1, "Escreva o nome")
      .max(120, "Use no máximo 120 letras"),
    vigente_de: dia("Informe o início"),
    vigente_ate: z.union([z.literal("").transform(() => null), dia("Confira a data final")]),
    adesao_padrao_centavos: dinheiro("Informe a adesão padrão"),
    faixas: z.array(esquemaFaixa).min(1, "Crie ao menos uma faixa").max(1000),
  })
  .superRefine((t, contexto) => {
    if (t.vigente_ate && t.vigente_ate < t.vigente_de) {
      contexto.addIssue({
        code: "custom",
        path: ["vigente_ate"],
        message: "O fim é antes do início",
      });
    }
    for (const [anterior, seguinte] of vizinhas(t.faixas)) {
      // As duas pontas são da faixa (R10): terminar e começar no mesmo centavo já sobrepõe.
      if (seguinte.faixa.fipe_de_centavos <= anterior.faixa.fipe_ate_centavos) {
        contexto.addIssue({
          code: "custom",
          path: ["faixas", seguinte.indice, "fipe_de_centavos"],
          message: "Começa dentro de outra faixa",
        });
      }
    }
  });

type Limites = {
  categoria_id: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
};

/** Pares de faixas seguidas da mesma categoria, do menor valor para o maior. */
function vizinhas<F extends Limites>(faixas: F[]) {
  const ordenadas = faixas
    .map((faixa, indice) => ({ faixa, indice }))
    .sort(
      (a, b) =>
        a.faixa.categoria_id.localeCompare(b.faixa.categoria_id) ||
        a.faixa.fipe_de_centavos - b.faixa.fipe_de_centavos,
    );
  return ordenadas
    .slice(1)
    .map((seguinte, i) => [ordenadas[i], seguinte] as const)
    .filter(([a, b]) => a.faixa.categoria_id === b.faixa.categoria_id);
}

/** O que a regra permite, mas costuma ser engano. Não impede de salvar. Chave: índice da faixa. */
export function avisosDasFaixas(faixas: FaixaEditada[]): Record<number, string> {
  const avisos: Record<number, string> = {};
  faixas.forEach((f, i) => {
    if (!Object.values(f.mensalidades).some((m) => m !== null)) {
      avisos[i] = "Sem mensalidade: veículos desta faixa não podem ser cotados.";
    }
  });
  const completas = faixas.map((f, i) => ({ ...f, i }));
  const comLimites = completas.filter(
    (f): f is typeof f & Limites => f.fipe_de_centavos !== null && f.fipe_ate_centavos !== null,
  );
  for (const [anterior, seguinte] of vizinhas(comLimites)) {
    if (seguinte.faixa.fipe_de_centavos > anterior.faixa.fipe_ate_centavos + 1) {
      avisos[seguinte.faixa.i] =
        "Há um vão antes desta faixa: veículos com valor ali não podem ser cotados.";
    }
  }
  return avisos;
}

/**
 * Muda o fim de uma faixa. Se a seguinte começava logo depois, o início dela acompanha, para o
 * limite ser mexido em um lugar só.
 */
export function mudarFim<F extends FaixaEditada>(
  faixas: F[],
  indice: number,
  fim: number | null,
): F[] {
  const antes = faixas[indice];
  return faixas.map((f, i) => {
    if (i === indice) return { ...f, fipe_ate_centavos: fim };
    const encostada =
      f.categoria_id === antes.categoria_id &&
      antes.fipe_ate_centavos !== null &&
      f.fipe_de_centavos === antes.fipe_ate_centavos + 1;
    return encostada && Number.isSafeInteger(fim) ? { ...f, fipe_de_centavos: Number(fim) + 1 } : f;
  });
}

/** A faixa seguinte à última da categoria, já encostada nela. */
export function proximaFaixa(faixas: FaixaEditada[], categoria_id: string): FaixaEditada {
  const ultima = faixas
    .filter((f) => f.categoria_id === categoria_id)
    .sort((a, b) => (a.fipe_ate_centavos ?? 0) - (b.fipe_ate_centavos ?? 0))
    .at(-1);
  return {
    categoria_id,
    fipe_de_centavos: ultima?.fipe_ate_centavos == null ? 0 : ultima.fipe_ate_centavos + 1,
    fipe_ate_centavos: null,
    adesao_centavos: null,
    participacao_tipo: ultima?.participacao_tipo ?? "percentual",
    participacao_centavos: ultima?.participacao_centavos ?? null,
    participacao_bps: ultima?.participacao_bps ?? null,
    cobra_rastreador: ultima?.cobra_rastreador ?? false,
    mensalidades: {},
  };
}

/** Categoria da primeira faixa com erro, para a tela abrir nela. */
export function categoriaComErro(erros: Erros, faixas: FaixaEditada[]): string | undefined {
  const indice = Object.keys(erros)
    .map((caminho) => /^faixas\.(\d+)\./.exec(caminho)?.[1])
    .find((i) => i !== undefined);
  return indice === undefined ? undefined : faixas[Number(indice)]?.categoria_id;
}

interface Vigencia {
  id: string;
  regional_id: string;
  vigente_de: string;
  vigente_ate: string | null;
}
export type Situacao = "valendo" | "futura" | "encerrada" | "substituida";

/** R4: entre as vigentes da regional, vale a de início mais recente. */
export function situacaoDaTabela(tabela: Vigencia, todas: Vigencia[], hoje: string): Situacao {
  if (tabela.vigente_de > hoje) return "futura";
  if (tabela.vigente_ate && tabela.vigente_ate < hoje) return "encerrada";
  const maisNova = todas.some(
    (t) =>
      t.regional_id === tabela.regional_id &&
      t.vigente_de > tabela.vigente_de &&
      t.vigente_de <= hoje &&
      (!t.vigente_ate || t.vigente_ate >= hoje),
  );
  return maisNova ? "substituida" : "valendo";
}

/** "2026-12-31" vira "2027-01-01". */
export function diaSeguinte(data: string): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
