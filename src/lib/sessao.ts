import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { clienteDoUsuario } from "./supabase/servidor";

export type Papel = "admin" | "vendedor";

export interface Usuario {
  id: string;
  nome: string;
  papel: Papel;
  baseId: string | null;
  whatsapp: string | null;
  ativo: boolean;
}

/** Usuário da sessão, ou null se não entrou ou não tem perfil. Lido uma vez por requisição. */
export const lerUsuario = cache(async (): Promise<Usuario | null> => {
  const supabase = await clienteDoUsuario();
  const { data: sessao } = await supabase.auth.getClaims();
  if (!sessao?.claims) return null;

  const { data, error } = await supabase
    .from("perfis")
    .select("id, nome, papel, base_id, whatsapp, ativo")
    .eq("id", sessao.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`Falha ao ler o perfil: ${error.message}`);
  if (!data) return null;

  return {
    id: data.id,
    nome: data.nome,
    papel: data.papel,
    baseId: data.base_id,
    whatsapp: data.whatsapp,
    ativo: data.ativo,
  };
});

/** Para páginas e ações internas: sem usuário ativo, volta ao login. */
export async function exigirUsuario(): Promise<Usuario> {
  const usuario = await lerUsuario();
  if (!usuario?.ativo) redirect("/entrar");
  return usuario;
}

/**
 * Para cada página e cada ação da Configuração. O vendedor recebe "não encontrada". O RLS
 * confere de novo no banco.
 */
export async function exigirAdmin(): Promise<Usuario> {
  const usuario = await exigirUsuario();
  if (usuario.papel !== "admin") notFound();
  return usuario;
}
