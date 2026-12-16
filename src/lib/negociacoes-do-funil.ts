import "server-only";
import type { FiltrosDoFunil } from "./funil";
import { filtrar } from "./filtrar";
import type { Etapa, MotivoDaPerda } from "./rotulos";
import { clienteDoUsuario } from "./supabase/servidor";

const LIMITE = 1000;

export interface NegociacaoNoFunil {
  id: string;
  etapa: Etapa;
  motivo_perda: MotivoDaPerda | null;
  perda_detalhe: string | null;
  cliente_nome: string;
  placa: string | null;
  marca: string;
  modelo: string;
  vendedor: { nome: string } | null;
  cotacoes: { mensalidade_final_centavos: number | null }[];
}

/** As negociações que a pessoa pode ver (RLS), as mexidas por último primeiro. */
export async function listarFunil({ busca, periodo, vendedor }: FiltrosDoFunil): Promise<{
  negociacoes: NegociacaoNoFunil[];
  /** Há mais do que cabe em uma leitura: os mais antigos ficaram de fora. */
  cortado: boolean;
}> {
  const supabase = await clienteDoUsuario();
  let consulta = supabase
    .from("negociacoes")
    .select(
      `id, etapa, motivo_perda, perda_detalhe, cliente_nome, placa, marca, modelo,
       vendedor:perfis(nome), cotacoes(mensalidade_final_centavos)`,
      { count: "exact" },
    )
    .order("atualizada_em", { ascending: false })
    .order("numero", { referencedTable: "cotacoes", ascending: false })
    .limit(1, { referencedTable: "cotacoes" })
    .limit(LIMITE);
  if (vendedor) consulta = consulta.eq("vendedor_id", vendedor);
  if (periodo) {
    const inicio = new Date(Date.now() - Number(periodo) * 24 * 60 * 60 * 1000);
    consulta = consulta.gte("criada_em", inicio.toISOString());
  }
  const { data, count, error } = await consulta.overrideTypes<
    NegociacaoNoFunil[],
    { merge: false }
  >();
  if (error) throw new Error(`Falha ao ler o funil: ${error.message}`);
  return {
    // Aqui, e não no banco, para achar sem acento e em qualquer ordem, como nas outras buscas.
    negociacoes: busca
      ? filtrar(
          data.map((n) => ({
            n,
            nome: [n.cliente_nome, n.placa, n.marca, n.modelo].join(" "),
          })),
          busca,
          LIMITE,
        ).visiveis.map(({ n }) => n)
      : data,
    cortado: (count ?? 0) > data.length,
  };
}

export async function listarVendedores(): Promise<{ id: string; nome: string }[]> {
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase.from("perfis").select("id, nome").order("nome");
  if (error) throw new Error(`Falha ao ler os vendedores: ${error.message}`);
  return data;
}
