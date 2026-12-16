"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

export interface EstadoEntrar {
  erro?: string;
  email?: string;
}

const credenciais = z.object({ email: z.email(), senha: z.string().min(1) });

export async function entrar(_: EstadoEntrar, formulario: FormData): Promise<EstadoEntrar> {
  const email = String(formulario.get("email") ?? "").trim();
  const dados = credenciais.safeParse({ email, senha: formulario.get("senha") });
  if (!dados.success) return { email, erro: "Preencha um e-mail válido e a senha." };

  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: dados.data.email,
    password: dados.data.senha,
  });
  if (error) {
    return {
      email,
      erro:
        error.code === "invalid_credentials"
          ? "E-mail ou senha incorretos."
          : "Não foi possível entrar agora. Espere um minuto e tente de novo.",
    };
  }

  const { data: perfil, error: falha } = await supabase
    .from("perfis")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (falha || !perfil?.ativo) {
    await supabase.auth.signOut({ scope: "local" });
    return {
      email,
      erro: falha
        ? "Não foi possível entrar agora. Tente de novo."
        : "Seu acesso está desativado. Fale com o administrador.",
    };
  }

  redirect("/negociacoes");
}

export async function sair(): Promise<void> {
  const supabase = await clienteDoUsuario();
  // Só este aparelho: o vendedor pode estar usando o celular e o computador.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}
