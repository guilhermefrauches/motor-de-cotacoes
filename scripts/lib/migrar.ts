import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { emTransacao, type Banco } from "./banco";

const PASTA = "supabase/migrations";

/**
 * Aplica as migrations que faltam, cada uma em uma transação. O registro fica na mesma
 * tabela que a CLI do Supabase usa, então dá para passar a usar a CLI depois.
 */
export async function migrar(banco: Banco): Promise<string[]> {
  await banco.query("create schema if not exists supabase_migrations");
  await banco.query(
    `create table if not exists supabase_migrations.schema_migrations (
       version text primary key, statements text[], name text
     )`,
  );
  const { rows } = await banco.query<{ version: string }>(
    "select version from supabase_migrations.schema_migrations",
  );
  const aplicadas = new Set(rows.map((l) => l.version));

  const novas: string[] = [];
  for (const arquivo of readdirSync(PASTA).filter((a) => a.endsWith(".sql")).sort()) {
    const [versao, ...resto] = path.basename(arquivo, ".sql").split("_");
    if (aplicadas.has(versao)) continue;

    const sql = readFileSync(path.join(PASTA, arquivo), "utf8");
    await emTransacao(banco, async () => {
      await banco.query(sql);
      await banco.query(
        "insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)",
        [versao, [sql], resto.join("_")],
      );
    });
    novas.push(arquivo);
  }
  return novas;
}
