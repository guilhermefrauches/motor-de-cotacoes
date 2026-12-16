import type { SupabaseClient } from "@supabase/supabase-js";
import type { Catalogo } from "@/lib/motor";
import { normalizar } from "@/lib/motor/normalizar";
import type { Linhas, NomeTabela } from "./linhas";
import { montarCatalogo } from "./montar";

const LINHAS_POR_PAGINA = 1000;

/** Chave primária de cada tabela: sem ordem fixa, as páginas poderiam repetir ou pular linhas. */
const CHAVES: Record<NomeTabela, string[]> = {
  regionais: ["id"],
  regional_ufs: ["uf"],
  bases: ["id"],
  base_regionais: ["base_id", "regional_id"],
  categorias: ["id"],
  servicos: ["id"],
  adicionais: ["id"],
  adicional_conflitos: ["adicional_a", "adicional_b"],
  planos: ["id"],
  plano_regionais: ["plano_id", "regional_id"],
  plano_servicos: ["plano_id", "regional_id", "servico_id"],
  plano_adicionais: ["plano_id", "regional_id", "adicional_id"],
  listas_veiculos: ["id"],
  lista_marcas: ["id"],
  tabelas_preco: ["id"],
  faixas: ["id"],
  faixa_mensalidades: ["faixa_id", "plano_id"],
};

/**
 * Lê do banco o catálogo para cotar um veículo, com a sessão do usuário (sob RLS).
 * Das listas de veículos vem só a marca pedida: é a única que o motor consulta (R8).
 */
export async function carregarCatalogo(
  supabase: SupabaseClient,
  { marca }: { marca: string },
): Promise<Catalogo> {
  const tabelas = Object.keys(CHAVES) as NomeTabela[];
  const resultados = await Promise.all(
    tabelas.map(async (tabela) => {
      const filtro =
        tabela === "lista_marcas" ? { marca_normalizada: normalizar(marca) } : undefined;
      return [tabela, await lerTudo(supabase, tabela, filtro)] as const;
    }),
  );
  return montarCatalogo(Object.fromEntries(resultados) as unknown as Linhas);
}

/**
 * Lê a tabela inteira, página por página. O Supabase corta respostas grandes sem avisar,
 * então a leitura só termina quando chega no total informado por ele.
 */
async function lerTudo(
  supabase: SupabaseClient,
  tabela: NomeTabela,
  filtro: Record<string, string> = {},
): Promise<unknown[]> {
  const linhas: unknown[] = [];
  for (;;) {
    let consulta = supabase.from(tabela).select("*", { count: "exact" }).match(filtro);
    for (const coluna of CHAVES[tabela]) consulta = consulta.order(coluna);

    const { data, count, error } = await consulta.range(
      linhas.length,
      linhas.length + LINHAS_POR_PAGINA - 1,
    );
    if (error) throw new Error(`Falha ao ler ${tabela}: ${error.message}`);
    if (count === null) throw new Error(`Leitura de ${tabela} sem o total de linhas.`);

    linhas.push(...data);
    if (linhas.length >= count) return linhas;
    if (data.length === 0) throw new Error(`Leitura incompleta de ${tabela}.`);
  }
}
