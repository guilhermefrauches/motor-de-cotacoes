"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { conferirMovimento, type Movimento } from "@/lib/funil";
import {
  conferirNegociacao,
  type DadosDaNegociacao,
  type ErrosDaNegociacao,
} from "@/lib/negociacao";
import { lerNegociacao } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

export interface RespostaAoSalvar {
  erro: string;
  campos?: ErrosDaNegociacao;
}

const CONFIRA = "Confira os campos destacados.";
const TENTE_DE_NOVO = "Não foi possível salvar agora. Nada foi perdido, tente de novo.";

/** Cria, ou corrige quando recebe o id. Ao salvar, leva para a negociação. */
export async function salvarNegociacao(
  id: string | null,
  dados: DadosDaNegociacao,
): Promise<RespostaAoSalvar> {
  const usuario = await exigirUsuario();

  const atual = id ? await lerNegociacao(String(id)) : null;
  if (id && !atual) return { erro: "Essa negociação não existe mais ou é de outro vendedor." };

  // O vendedor usa sempre a base do perfil, não importa o que o navegador mandou.
  const base =
    atual?.base_id ?? (usuario.papel === "admin" ? String(dados?.base_id ?? "") : usuario.baseId);

  const supabase = await clienteDoUsuario();
  const { count, error: falha } = await supabase
    .from("base_regionais")
    .select("regional_id", { count: "exact", head: true })
    .eq("base_id", base ?? "");
  if (falha) return { erro: TENTE_DE_NOVO };

  // Todos os erros de uma vez, para a pessoa corrigir uma vez só.
  const { linha, erros: campos = {} } = conferirNegociacao(dados);
  if (!base) campos.base_id = "Escolha a base";
  // R2: sem estado, só dá para cotar quando a base atende uma regional só.
  if (!dados?.uf && count !== 1) campos.uf = "Escolha o estado de circulação";
  if (!linha || Object.keys(campos).length > 0) return { erro: CONFIRA, campos };

  const tabela = supabase.from("negociacoes");
  const { data, error } = await (atual
    ? tabela.update(linha).eq("id", atual.id)
    : tabela.insert({ ...linha, base_id: base })
  )
    .select("id")
    .single();
  if (error) {
    console.error("Falha ao salvar a negociação:", error.code, error.message);
    return error.code === "23503"
      ? { erro: CONFIRA, campos: { base_id: "Escolha a base" } }
      : { erro: TENTE_DE_NOVO };
  }

  // Troca a entrada do histórico: voltar não reabre o formulário já salvo.
  redirect(`/negociacoes/${data.id}`, RedirectType.replace);
}

/** Muda a etapa no funil. O RLS decide se a negociação é da pessoa. Devolve o erro, se houver. */
export async function moverEtapa(id: string, movimento: Movimento): Promise<string | null> {
  await exigirUsuario();
  const { linha, erro } = conferirMovimento(movimento);
  if (!linha) return erro;

  const atual = await lerNegociacao(String(id));
  if (!atual) return "Essa negociação não existe mais ou é de outro vendedor.";

  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("negociacoes")
    .update(linha)
    .eq("id", atual.id)
    .select("id");
  if (error || data.length === 0) {
    console.error("Falha ao mover a negociação:", error?.code, error?.message);
    return "Não foi possível mover agora. Tente de novo.";
  }
  // A etapa aparece no funil, na lista e na negociação, que podem estar guardados no navegador.
  revalidatePath("/", "layout");
  return null;
}
