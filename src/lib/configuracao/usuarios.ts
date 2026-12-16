import "server-only";
import { z } from "zod";
import { exigirAdmin, type Papel } from "@/lib/sessao";
import { clienteDeServico } from "@/lib/supabase/servico";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

/**
 * O e-mail fica no login, não no perfil, e só a chave secreta o lê. Por isso cada leitura aqui
 * confere o admin, além da página.
 */

export interface UsuarioDaConfiguracao {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  base_id: string | null;
  whatsapp: string | null;
  ativo: boolean;
}
type Perfil = Omit<UsuarioDaConfiguracao, "email">;

const COLUNAS = "id, nome, papel, base_id, whatsapp, ativo";
const POR_PAGINA = 1000;

export async function listarUsuarios(): Promise<UsuarioDaConfiguracao[]> {
  await exigirAdmin();
  const supabase = await clienteDoUsuario();
  const [{ data: perfis, error }, emails] = await Promise.all([
    supabase
      .from("perfis")
      .select(COLUNAS)
      .order("ativo", { ascending: false })
      .order("nome")
      .overrideTypes<Perfil[], { merge: false }>(),
    lerEmails(),
  ]);
  if (error) throw new Error(`Falha ao ler os usuários: ${error.message}`);
  return perfis.map((p) => ({ ...p, email: emails.get(p.id) ?? "" }));
}

async function lerEmails(): Promise<Map<string, string>> {
  const { admin } = clienteDeServico().auth;
  const emails = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: POR_PAGINA });
    if (error) throw new Error(`Falha ao ler os e-mails: ${error.message}`);
    for (const u of data.users) emails.set(u.id, u.email ?? "");
    if (data.users.length < POR_PAGINA) return emails;
  }
}

export async function lerUsuarioDaConfiguracao(id: string): Promise<UsuarioDaConfiguracao | null> {
  await exigirAdmin();
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await clienteDoUsuario();
  const { data: perfil, error } = await supabase
    .from("perfis")
    .select(COLUNAS)
    .eq("id", id)
    .maybeSingle<Perfil>();
  if (error) throw new Error(`Falha ao ler o usuário: ${error.message}`);
  if (!perfil) return null;
  const { data, error: falha } = await clienteDeServico().auth.admin.getUserById(id);
  if (falha) throw new Error(`Falha ao ler o e-mail: ${falha.message}`);
  return { ...perfil, email: data.user.email ?? "" };
}
