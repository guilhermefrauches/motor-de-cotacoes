import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { carregarAmbiente, executar, exigir } from "./lib/ambiente";
import { comBanco, type Banco } from "./lib/banco";
import { lerDados, paraLinhas } from "./lib/dados";
import { ConfiguracaoJaCarregada, semear } from "./lib/semear";

const BASE_DO_VENDEDOR = "ligados-internos";

executar(async () => {
  carregarAmbiente();
  // Confere o ambiente inteiro antes de gravar qualquer coisa.
  const usuarios = [
    {
      email: exigir("SEED_ADMIN_EMAIL"),
      senha: exigir("SEED_ADMIN_SENHA"),
      perfil: {
        nome: "Admin de teste",
        papel: "admin",
        base_id: null,
        whatsapp: process.env.SEED_ADMIN_WHATSAPP?.trim() || null,
      },
    },
    {
      email: exigir("SEED_VENDEDOR_EMAIL"),
      senha: exigir("SEED_VENDEDOR_SENHA"),
      perfil: {
        nome: "Vendedor de teste",
        papel: "vendedor",
        base_id: BASE_DO_VENDEDOR,
        whatsapp: process.env.SEED_VENDEDOR_WHATSAPP?.trim() || null,
      },
    },
  ];
  const supabase = createClient(exigir("NEXT_PUBLIC_SUPABASE_URL"), exigir("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await comBanco(async (banco) => {
    try {
      const contagens = await semear(banco, paraLinhas(lerDados()), {
        recarregar: process.argv.includes("--recarregar"),
      });
      console.table(contagens);
    } catch (erro) {
      // Segue para os usuários: uma execução anterior pode ter parado antes deles.
      if (!(erro instanceof ConfiguracaoJaCarregada)) throw erro;
      console.log(erro.message);
    }

    for (const { email, senha, perfil } of usuarios) {
      const id = await garantirUsuario(supabase, banco, email, senha);
      await banco.query(
        `insert into public.perfis (id, nome, papel, base_id, whatsapp)
         values ($1, $2, $3, $4, $5)
         on conflict (id) do update
           set whatsapp = coalesce(excluded.whatsapp, perfis.whatsapp)`,
        [id, perfil.nome, perfil.papel, perfil.base_id, perfil.whatsapp],
      );
      console.log(`Usuário de teste pronto: ${perfil.papel}`);
    }
  });
});

/** Cria o usuário já confirmado. Se o e-mail já existir, mantém a conta e a senha atuais. */
async function garantirUsuario(
  supabase: SupabaseClient,
  banco: Banco,
  email: string,
  senha: string,
): Promise<string> {
  const { rows } = await banco.query<{ id: string }>(
    "select id from auth.users where lower(email) = lower($1)",
    [email],
  );
  if (rows.length > 0) return rows[0].id;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
  });
  if (error) throw new Error(`Falha ao criar usuário de teste: ${error.message}`);
  return data.user.id;
}
