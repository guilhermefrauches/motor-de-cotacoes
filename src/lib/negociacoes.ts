import "server-only";
import { cache } from "react";
import { z } from "zod";
import type { TipoVeiculo } from "@/lib/motor";
import type { Etapa, MotivoDaPerda } from "./rotulos";
import { clienteDoUsuario } from "./supabase/servidor";

/** Leituras sob RLS: o vendedor só enxerga as próprias negociações. */

const LIMITE_DA_LISTA = 100;

export interface Negociacao {
  id: string;
  vendedor_id: string;
  base_id: string;
  etapa: Etapa;
  motivo_perda: MotivoDaPerda | null;
  perda_detalhe: string | null;
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string | null;
  placa: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo: number | null;
  valor_fipe_centavos: number;
  uf: string | null;
}

export interface NegociacaoNaLista {
  id: string;
  etapa: Etapa;
  cliente_nome: string;
  marca: string;
  modelo: string;
  vendedor: { nome: string } | null;
  cotacoes: {
    numero: number;
    status: "ok" | "fora_da_tabela";
    mensalidade_final_centavos: number | null;
  }[];
}

export async function listarNegociacoes(): Promise<{
  negociacoes: NegociacaoNaLista[];
  total: number;
}> {
  const supabase = await clienteDoUsuario();
  const { data, count, error } = await supabase
    .from("negociacoes")
    .select(
      `id, etapa, cliente_nome, marca, modelo, vendedor:perfis(nome),
       cotacoes(numero, status, mensalidade_final_centavos)`,
      { count: "exact" },
    )
    .order("criada_em", { ascending: false })
    .limit(LIMITE_DA_LISTA)
    .order("numero", { referencedTable: "cotacoes", ascending: false })
    .limit(1, { referencedTable: "cotacoes" })
    .overrideTypes<NegociacaoNaLista[], { merge: false }>();
  if (error) throw new Error(`Falha ao ler as negociações: ${error.message}`);
  return { negociacoes: data, total: count ?? data.length };
}

/** Null quando não existe ou é de outro vendedor: para quem pergunta, dá no mesmo. */
export const lerNegociacao = cache(async (id: string): Promise<Negociacao | null> => {
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("negociacoes")
    .select(
      `id, vendedor_id, base_id, etapa, motivo_perda, perda_detalhe, cliente_nome, cliente_celular, cliente_email, placa,
       tipo, marca, modelo, ano_modelo, valor_fipe_centavos, uf`,
    )
    .eq("id", id)
    .maybeSingle<Negociacao>();
  if (error) throw new Error(`Falha ao ler a negociação: ${error.message}`);
  return data;
});

export interface OpcoesDoFormulario {
  regionais: { nome: string; ufs: string[] }[];
  bases: { id: string; nome: string; qtd_regionais: number }[];
}

export async function lerOpcoesDoFormulario(): Promise<OpcoesDoFormulario> {
  const supabase = await clienteDoUsuario();
  const [regionais, bases] = await Promise.all([
    supabase
      .from("regionais")
      .select("nome, regional_ufs(uf)")
      .order("nome")
      .overrideTypes<{ nome: string; regional_ufs: { uf: string }[] }[], { merge: false }>(),
    supabase
      .from("bases")
      .select("id, nome, base_regionais(regional_id)")
      .order("nome")
      .overrideTypes<
        { id: string; nome: string; base_regionais: { regional_id: string }[] }[],
        { merge: false }
      >(),
  ]);
  if (regionais.error) throw new Error(`Falha ao ler as regionais: ${regionais.error.message}`);
  if (bases.error) throw new Error(`Falha ao ler as bases: ${bases.error.message}`);

  return {
    regionais: regionais.data.map((r) => ({
      nome: r.nome,
      ufs: r.regional_ufs.map((l) => l.uf).sort(),
    })),
    bases: bases.data.map((b) => ({
      id: b.id,
      nome: b.nome,
      qtd_regionais: b.base_regionais.length,
    })),
  };
}
