import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ambientePublico, OPCOES_DO_COOKIE } from "@/lib/supabase/ambiente";

/**
 * Renova a sessão e manda para o login quem não entrou. É só a primeira barreira:
 * a permissão de verdade é conferida em cada página, em cada ação e no RLS.
 */
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  const { url, chavePublica } = ambientePublico();

  const supabase = createServerClient(url, chavePublica, {
    cookieOptions: OPCOES_DO_COOKIE,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (novos, cabecalhos) => {
        for (const { name, value } of novos) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of novos) resposta.cookies.set(name, value, options);
        // Impede que uma CDN guarde a resposta com a sessão de alguém.
        for (const [nome, valor] of Object.entries(cabecalhos)) resposta.headers.set(nome, valor);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (data?.claims || request.nextUrl.pathname === "/entrar") return resposta;

  const login = NextResponse.redirect(new URL("/entrar", request.url));
  // Leva junto os cookies que o Supabase mandou apagar ou trocar.
  for (const cookie of resposta.cookies.getAll()) login.cookies.set(cookie);
  login.headers.set("Cache-Control", "private, no-store");
  return login;
}

export const config = {
  // Fora daqui: arquivos do Next, ícones e a proposta pública.
  matcher: ["/((?!_next/|p/|icon|apple-icon|opengraph-image|favicon|robots.txt).*)"],
};
