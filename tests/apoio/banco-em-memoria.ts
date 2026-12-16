import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Banco } from "../../scripts/lib/banco";
import { lerDados, paraLinhas } from "../../scripts/lib/dados";
import { migrar } from "../../scripts/lib/migrar";
import { semear } from "../../scripts/lib/semear";

/** O que o Supabase já traz pronto: papéis, usuários e privilégios abertos por padrão. */
const COMO_O_SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create schema extensions;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

/** Postgres de verdade, em memória, com as migrations do projeto e o dados.json. */
export async function criarBancoEmMemoria() {
  const pg = new PGlite({ extensions: { btree_gist, pgcrypto } });
  await pg.exec(COMO_O_SUPABASE);

  const banco: Banco = {
    async query<L>(sql: string, parametros?: unknown[]) {
      const r = parametros
        ? await pg.query<L>(sql, parametros)
        : ((await pg.exec(sql)).at(-1) as Awaited<ReturnType<typeof pg.query<L>>> | undefined);
      return { rows: r?.rows ?? [], rowCount: r?.affectedRows || r?.rows.length || 0 };
    },
  };
  await migrar(banco);
  await semear(banco, paraLinhas(lerDados()));

  const ids = { admin: randomUUID() as string, vendedor: randomUUID() as string };
  await banco.query("insert into auth.users (id) values ($1), ($2)", [ids.admin, ids.vendedor]);
  await banco.query(
    `insert into public.perfis (id, nome, papel, base_id)
     select $1::uuid, 'Admin', 'admin', null
     union all select $2::uuid, 'Vendedor', 'vendedor', min(id) from public.bases`,
    [ids.admin, ids.vendedor],
  );

  /** Executa como aquele usuário, com o RLS valendo, como a API do Supabase faz. */
  async function como<T>(quem: keyof typeof ids | "anônimo", usar: () => Promise<T>): Promise<T> {
    const papel = quem === "anônimo" ? "anon" : "authenticated";
    await banco.query("select set_config('request.jwt.claims', $1, false)", [
      JSON.stringify(quem === "anônimo" ? {} : { sub: ids[quem] }),
    ]);
    await banco.query(`set role ${papel}`);
    try {
      return await usar();
    } finally {
      // Depois de um erro dentro de uma transação, quem chamou volta ao savepoint e o papel junto.
      await banco.query("reset role").catch(() => {});
    }
  }

  /** Só o `rpc`, que é o que a leitura do catálogo e as gravações usam. */
  const supabase = {
    async rpc(nome: string, parametros: Record<string, unknown>) {
      const lista = Object.keys(parametros)
        .map((n, i) => `${n} => $${i + 1}`)
        .join(", ");
      try {
        const { rows } = await pg.query<{ r: unknown }>(
          `select public.${nome}(${lista}) as r`,
          Object.values(parametros),
        );
        return { data: rows[0].r, error: null };
      } catch (erro) {
        const { code, message } = erro as { code?: string; message: string };
        return { data: null, error: { code, message } };
      }
    },
  } as unknown as SupabaseClient;

  return { banco, ids, como, supabase };
}

export type BancoEmMemoria = Awaited<ReturnType<typeof criarBancoEmMemoria>>;
