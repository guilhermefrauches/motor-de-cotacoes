import "server-only";
import { createClient } from "@supabase/supabase-js";
import { ambientePublico } from "./ambiente";

/**
 * Cliente com a chave secreta, que ignora o RLS. Só para gravar cotação, marcar envio e ler a
 * proposta pública. Quem usa confere antes se a pessoa pode. Este é o único arquivo que lê a
 * chave, e o "server-only" quebra o build se uma tela o importar.
 */
export function clienteDeServico() {
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!chave) throw new Error("Configure SUPABASE_SECRET_KEY no servidor.");
  return createClient(ambientePublico().url, chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
