import { Client } from "pg";
import { exigir } from "./ambiente";

/** O mínimo que os scripts usam do cliente do Postgres. */
export interface Banco {
  query<L = Record<string, unknown>>(
    sql: string,
    parametros?: unknown[],
  ): Promise<{ rows: L[]; rowCount: number | null }>;
}

/** Conecta pela DATABASE_URL, executa e sempre fecha a conexão. */
export async function comBanco<T>(usar: (banco: Banco) => Promise<T>): Promise<T> {
  let url: URL;
  try {
    url = new URL(exigir("DATABASE_URL"));
  } catch (erro) {
    if (erro instanceof Error && erro.message.startsWith("Falta")) throw erro;
    throw new Error(
      "DATABASE_URL inválida. Se a senha tem caracteres como @, # ou /, codifique-os (ex.: @ vira %40).",
    );
  }
  // O certificado do pooler é assinado pela CA do Supabase, que o Node não conhece:
  // a conexão é criptografada, mas o certificado não é conferido.
  url.searchParams.delete("sslmode");
  const cliente = new Client({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: false },
  });
  await cliente.connect();
  try {
    return await usar(cliente as unknown as Banco);
  } finally {
    await cliente.end();
  }
}

/** Tudo ou nada. */
export async function emTransacao<T>(banco: Banco, usar: () => Promise<T>): Promise<T> {
  await banco.query("begin");
  try {
    const resultado = await usar();
    await banco.query("commit");
    return resultado;
  } catch (erro) {
    await banco.query("rollback");
    throw erro;
  }
}
