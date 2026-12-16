import "server-only";
import { hojeEmSaoPaulo, inicioDoDiaEmSaoPaulo } from "./formato";
import { ETAPAS_ABERTAS, type Etapa } from "./rotulos";
import { clienteDoUsuario } from "./supabase/servidor";

export interface ResumoDoDia {
  /** Por etapa, só as que ainda podem virar venda. */
  abertas: { etapa: Etapa; quantas: number }[];
  vendas: number;
  cotacoesHoje: number;
  enviadasHoje: number;
}

/** Conta o que a pessoa pode ver (RLS): o vendedor, o dele; o admin, o de todos. */
export async function lerResumoDoDia(): Promise<ResumoDoDia> {
  const supabase = await clienteDoUsuario();
  const inicio = inicioDoDiaEmSaoPaulo(hojeEmSaoPaulo());
  const contar = (tabela: string, coluna: string) =>
    supabase.from(tabela).select(coluna, { count: "exact", head: true });
  const naEtapa = (etapa: Etapa) => ler(contar("negociacoes", "id").eq("etapa", etapa));

  const [abertas, vendas, cotacoesHoje, enviadasHoje] = await Promise.all([
    Promise.all(ETAPAS_ABERTAS.map(async (etapa) => ({ etapa, quantas: await naEtapa(etapa) }))),
    naEtapa("venda"),
    ler(contar("cotacoes", "id").gte("criada_em", inicio)),
    ler(contar("propostas", "cotacao_id").gte("enviada_em", inicio)),
  ]);
  return { abertas, vendas, cotacoesHoje, enviadasHoje };
}

async function ler(
  consulta: PromiseLike<{ count: number | null; error: { message: string } | null }>,
): Promise<number> {
  const { count, error } = await consulta;
  // Um zero no lugar de uma falha enganaria quem lê.
  if (error || count === null) throw new Error(`Falha ao ler o resumo: ${error?.message}`);
  return count;
}
