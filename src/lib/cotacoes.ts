import "server-only";
import { z } from "zod";
import type { Retrato } from "./cotacao/retrato";
import { clienteDoUsuario } from "./supabase/servidor";

/** Leituras sob RLS: quem vê a negociação vê as cotações dela. */

const LIMITE_DA_LISTA = 100;

export interface CotacaoNaLista {
  id: string;
  numero: number;
  criada_em: string;
  status: "ok" | "fora_da_tabela";
  mensalidade_final_centavos: number | null;
  valida_ate: string | null;
  cliente: string;
  marca: string;
  modelo: string;
  cotado_por: string;
  planos: Retrato["planos"];
}

export async function listarCotacoes(
  negociacaoId?: string,
): Promise<{ cotacoes: CotacaoNaLista[]; total: number }> {
  const supabase = await clienteDoUsuario();
  let consulta = supabase
    .from("cotacoes")
    .select(
      `id, numero, criada_em, status, mensalidade_final_centavos, valida_ate,
       cliente:retrato->cliente->>nome, marca:retrato->veiculo->>marca,
       modelo:retrato->veiculo->>modelo, cotado_por:retrato->cotado_por->>nome,
       planos:retrato->planos`,
      { count: "exact" },
    )
    .order("numero", { ascending: false })
    .limit(LIMITE_DA_LISTA);
  if (negociacaoId) consulta = consulta.eq("negociacao_id", negociacaoId);

  const { data, count, error } = await consulta.overrideTypes<CotacaoNaLista[], { merge: false }>();
  if (error) throw new Error(`Falha ao ler as cotações: ${error.message}`);
  return { cotacoes: data, total: count ?? data.length };
}

export interface Cotacao {
  id: string;
  numero: number;
  criada_em: string;
  negociacao_id: string;
  retrato: Retrato;
}

/** Null quando não existe ou é de outro vendedor. */
export async function lerCotacao(id: string): Promise<Cotacao | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("cotacoes")
    .select("id, numero, criada_em, negociacao_id, retrato")
    .eq("id", id)
    .maybeSingle<Cotacao>();
  if (error) throw new Error(`Falha ao ler a cotação: ${error.message}`);
  return data;
}
