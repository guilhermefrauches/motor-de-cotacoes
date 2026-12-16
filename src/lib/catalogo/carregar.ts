import type { SupabaseClient } from "@supabase/supabase-js";
import type { Catalogo } from "@/lib/motor";
import { normalizar } from "@/lib/motor/normalizar";
import type { Linhas } from "./linhas";
import { montarCatalogo } from "./montar";

/**
 * Lê do banco o catálogo para cotar um veículo, com a sessão do usuário (sob RLS) e sem cache:
 * o que o admin salvou vale na cotação seguinte. Vem tudo de uma consulta só, para uma gravação
 * no meio da leitura não misturar preços antigos e novos.
 */
export async function carregarCatalogo(
  supabase: SupabaseClient,
  { marca }: { marca: string },
): Promise<Catalogo> {
  const { data, error } = await supabase.rpc("ler_catalogo", { p_marca: normalizar(marca) });
  if (error) throw new Error(`Falha ao ler o catálogo: ${error.message}`);
  return montarCatalogo(data as Linhas);
}
