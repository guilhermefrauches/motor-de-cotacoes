// As NEXT_PUBLIC_ precisam ser citadas por extenso: o Next troca o texto no build.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chavePublica = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function ambientePublico(): { url: string; chavePublica: string } {
  if (!url || !chavePublica) {
    throw new Error(
      "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY antes do build.",
    );
  }
  return { url, chavePublica };
}

/**
 * O navegador nunca fala com o Supabase neste app, então o JavaScript da página não
 * precisa ler a sessão. Fechado, um script malicioso também não consegue.
 */
export const OPCOES_DO_COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;
