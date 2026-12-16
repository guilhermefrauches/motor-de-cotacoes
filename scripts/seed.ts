import { createClient } from "@supabase/supabase-js";
import { carregarAmbiente, executar, exigir } from "./lib/ambiente";
import { comBanco } from "./lib/banco";
import { lerDados, paraLinhas } from "./lib/dados";
import { ConfiguracaoJaCarregada, semear } from "./lib/semear";
import { prepararUsuarios, restaurarPerfis, type UsuarioDeTeste } from "./lib/usuarios";

const BASE_DO_VENDEDOR = "ligados-internos";

executar(async () => {
  carregarAmbiente();
  // Confere o ambiente inteiro antes de gravar qualquer coisa.
  const usuarios: UsuarioDeTeste[] = [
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

  const recarregar = process.argv.includes("--recarregar");
  const linhas = paraLinhas(lerDados());
  await comBanco(async (banco) => {
    const preparar = () =>
      prepararUsuarios(supabase.auth.admin, banco, usuarios, { restaurar: recarregar });
    // Antes da configuração: se a recarga for recusada, os logins de teste já voltaram.
    if (recarregar) {
      await restaurarPerfis(banco, usuarios, linhas.bases);
      await preparar();
    }
    try {
      console.table(await semear(banco, linhas, { recarregar }));
    } catch (erro) {
      // Segue para os usuários: uma execução anterior pode ter parado antes deles.
      if (!(erro instanceof ConfiguracaoJaCarregada)) throw erro;
      console.log(erro.message);
    }
    if (!recarregar) await preparar();
  });
});
