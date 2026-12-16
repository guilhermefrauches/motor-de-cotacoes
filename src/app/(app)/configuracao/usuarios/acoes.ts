"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import type { RespostaDaConfiguracao } from "@/app/(app)/configuracao/acoes";
import {
  conferir,
  type DadosDoUsuario,
  type DadosDoUsuarioNovo,
  esquemaUsuario,
  esquemaUsuarioNovo,
} from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";
import { clienteDeServico } from "@/lib/supabase/servico";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

/**
 * O perfil (nome, papel, base) é gravado com a sessão do admin, sob RLS. A chave secreta só entra
 * no que o login do Supabase exige: criar a conta e trocar a senha.
 */

const CONFIRA = "Confira os campos destacados.";
const TENTE_DE_NOVO = "Não foi possível salvar agora. Nada foi alterado, tente de novo.";
const NAO_EXISTE = "Este usuário não existe mais. Volte para a lista.";
const ULTIMO_ADMIN = "O sistema precisa de ao menos um administrador ativo.";

export interface AcessoCriado {
  email: string;
  /** Aparece uma vez. O banco só guarda o código embaralhado. */
  senha: string;
}

function falhou(contexto: string, erro: { code?: string; message: string }): string {
  console.error(`${contexto}:`, erro.code, erro.message);
  if (erro.code === "23503") return "A base escolhida foi excluída. Recarregue a página.";
  if (erro.code === "P0001") return ULTIMO_ADMIN;
  return TENTE_DE_NOVO;
}

/** Sem letras que se confundem (0 e o, 1 e l), porque alguém vai ditar ou digitar. */
function gerarSenha(): string {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  const grupo = () => Array.from({ length: 5 }, () => letras[randomInt(letras.length)]).join("");
  return [grupo(), grupo(), grupo()].join("-");
}

export async function criarUsuario(
  recebido: DadosDoUsuarioNovo,
): Promise<RespostaDaConfiguracao | AcessoCriado> {
  await exigirAdmin();
  const { dados, erros } = conferir(esquemaUsuarioNovo, recebido);
  if (!dados) return { erro: CONFIRA, campos: erros };

  const { email, ...perfil } = dados;
  const { admin } = clienteDeServico().auth;
  const senha = gerarSenha();
  const { data, error } = await admin.createUser({ email, password: senha, email_confirm: true });
  if (error) {
    if (error.code === "email_exists") {
      return { erro: CONFIRA, campos: { email: "Já existe um usuário com esse e-mail" } };
    }
    return { erro: falhou("Falha ao criar o login", error) };
  }

  const supabase = await clienteDoUsuario();
  const { error: falha } = await supabase.from("perfis").insert({ ...perfil, id: data.user.id });
  if (falha) {
    // Login sem perfil não entra em lugar nenhum e prenderia o e-mail.
    const { error: sobrou } = await admin.deleteUser(data.user.id);
    if (sobrou) console.error("Falha ao desfazer o login:", data.user.id, sobrou.message);
    return { erro: falhou("Falha ao criar o perfil", falha) };
  }
  revalidatePath("/", "layout");
  return { email, senha };
}

export async function salvarUsuario(
  id: string,
  recebido: DadosDoUsuario,
): Promise<RespostaDaConfiguracao> {
  const eu = await exigirAdmin();
  if (!z.uuid().safeParse(id).success) return { erro: NAO_EXISTE };
  const { dados, erros } = conferir(esquemaUsuario, recebido);
  if (!dados) return { erro: CONFIRA, campos: erros };
  if (id === eu.id && (dados.papel !== "admin" || !dados.ativo)) {
    return { erro: "Você não pode tirar o seu próprio acesso. Peça a outro administrador." };
  }

  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase.from("perfis").update(dados).eq("id", id).select("id");
  if (error) return { erro: falhou("Falha ao salvar o usuário", error) };
  if (data.length === 0) return { erro: NAO_EXISTE };
  revalidatePath("/", "layout");
  redirect("/configuracao/usuarios?feito=salvo", RedirectType.replace);
}

export async function redefinirSenha(id: string): Promise<RespostaDaConfiguracao | AcessoCriado> {
  const eu = await exigirAdmin();
  if (!z.uuid().safeParse(id).success) return { erro: NAO_EXISTE };
  // Trocar a própria derrubaria a sessão antes de dar tempo de anotar.
  if (id === eu.id) return { erro: "Peça a outro administrador para trocar a sua senha." };

  const supabase = await clienteDoUsuario();
  const { data: perfil, error } = await supabase
    .from("perfis")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (error) return { erro: falhou("Falha ao ler o usuário", error) };
  if (!perfil) return { erro: NAO_EXISTE };

  const senha = gerarSenha();
  const { data, error: falha } = await clienteDeServico().auth.admin.updateUserById(id, {
    password: senha,
  });
  if (falha) return { erro: falhou("Falha ao trocar a senha", falha) };
  return { email: data.user.email ?? "", senha };
}
