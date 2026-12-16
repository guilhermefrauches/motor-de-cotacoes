import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { ambientePublico, OPCOES_DO_COOKIE } from "./ambiente";

/** Cliente com a sessão do usuário: tudo passa pelo RLS. Um novo a cada requisição. */
export async function clienteDoUsuario() {
  const { url, chavePublica } = ambientePublico();
  const jar = await cookies();
  // O Supabase compara a validade da sessão com o relógio, então nada daqui em diante
  // pode entrar em uma página pré-renderizada.
  await io();
  return createServerClient(url, chavePublica, {
    cookieOptions: OPCOES_DO_COOKIE,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (novos) => {
        try {
          for (const { name, value, options } of novos) jar.set(name, value, options);
        } catch {
          // Páginas não podem gravar cookies. Quem renova a sessão é o proxy.
        }
      },
    },
  });
}
