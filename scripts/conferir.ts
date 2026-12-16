import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { carregarCatalogo } from "@/lib/catalogo";
import { cotar } from "@/lib/motor";
import { carregarAmbiente, executar, exigir } from "./lib/ambiente";
import { lerDados } from "./lib/dados";

/**
 * Roda os casos de conferência com o catálogo lido do Supabase, pelo mesmo caminho do app:
 * chave pública, login de vendedor e RLS.
 */
executar(async () => {
  carregarAmbiente();
  const supabase = createClient(
    exigir("NEXT_PUBLIC_SUPABASE_URL"),
    exigir("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { error } = await supabase.auth.signInWithPassword({
    email: exigir("SEED_VENDEDOR_EMAIL"),
    password: exigir("SEED_VENDEDOR_SENHA"),
  });
  if (error) throw new Error(`Login do vendedor de teste falhou: ${error.message}`);

  const { casos } = lerDados().casos_de_conferencia;
  let certos = 0;
  for (const { id, titulo, entrada, esperado } of casos) {
    const catalogo = await carregarCatalogo(supabase, { marca: entrada.marca });
    const obtido = cotar(entrada, catalogo);
    const bateu = isDeepStrictEqual(obtido, esperado);
    if (bateu) certos++;
    console.log(`${bateu ? "OK    " : "FALHOU"} ${id} ${titulo}`);
    if (!bateu) console.log({ esperado: JSON.stringify(esperado), obtido: JSON.stringify(obtido) });
  }
  console.log(`\n${certos} de ${casos.length} casos batem com o banco.`);
  if (certos !== casos.length) process.exitCode = 1;
});
