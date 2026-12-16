import type { SupabaseClient } from "@supabase/supabase-js";
import { emTransacao, type Banco } from "./banco";
import type { Linhas } from "@/lib/catalogo";

export interface UsuarioDeTeste {
  email: string;
  senha: string;
  perfil: {
    nome: string;
    papel: "admin" | "vendedor";
    base_id: string | null;
    whatsapp: string | null;
  };
}

type Login = Pick<SupabaseClient["auth"]["admin"], "createUser" | "updateUserById">;

async function idDe(banco: Banco, email: string): Promise<string | undefined> {
  const { rows } = await banco.query<{ id: string }>(
    "select id from auth.users where lower(email) = lower($1)",
    [email],
  );
  return rows[0]?.id;
}

/**
 * Volta o perfil dos usuários de teste ao original. Roda antes de recarregar a configuração: se o
 * vendedor estivesse em uma base criada pela tela, ela não poderia ser apagada.
 */
export async function restaurarPerfis(
  banco: Banco,
  usuarios: UsuarioDeTeste[],
  bases: Linhas["bases"],
): Promise<void> {
  await emTransacao(banco, async () => {
    // O admin vem primeiro: o banco recusa ficar sem nenhum no meio do caminho.
    const ordem = [...usuarios].sort((a, b) => a.perfil.papel.localeCompare(b.perfil.papel));
    for (const { email, perfil } of ordem) {
      const base = bases.find((b) => b.id === perfil.base_id);
      if (base) {
        // A base original pode ter sido excluída. A recarga confere o resto dela.
        await banco.query(
          `insert into public.bases (id, nome, publico) values ($1, $2, $3)
           on conflict (id) do nothing`,
          [base.id, base.nome, base.publico],
        );
      }
      await banco.query(
        `update public.perfis
         set nome = $2, papel = $3, base_id = $4, whatsapp = $5, ativo = true
         where id = (select id from auth.users where lower(email) = lower($1))`,
        [email, perfil.nome, perfil.papel, perfil.base_id, perfil.whatsapp],
      );
    }
  });
}

/**
 * Deixa os usuários prontos para entrar. Quem já existe mantém a senha e o perfil, a não ser com
 * `restaurar`, que devolve a senha do ambiente. Trocar a senha encerra as sessões abertas.
 */
export async function prepararUsuarios(
  login: Login,
  banco: Banco,
  usuarios: UsuarioDeTeste[],
  { restaurar = false } = {},
): Promise<void> {
  for (const { email, senha, perfil } of usuarios) {
    let id = await idDe(banco, email);
    if (!id) {
      const { data, error } = await login.createUser({
        email,
        password: senha,
        email_confirm: true,
      });
      if (error) throw new Error(`Falha ao criar usuário de teste: ${error.message}`);
      id = data.user.id;
    } else if (restaurar) {
      const { error } = await login.updateUserById(id, { password: senha });
      if (error) throw new Error(`Falha ao restaurar a senha de teste: ${error.message}`);
    }
    await banco.query(
      `insert into public.perfis (id, nome, papel, base_id, whatsapp)
       values ($1, $2, $3, $4, $5)
       on conflict (id) do update
         set whatsapp = coalesce(excluded.whatsapp, perfis.whatsapp)`,
      [id, perfil.nome, perfil.papel, perfil.base_id, perfil.whatsapp],
    );
    const feito = restaurar ? "restaurado" : "pronto";
    console.log(`Usuário de teste ${feito}: ${perfil.papel}`);
  }
}
