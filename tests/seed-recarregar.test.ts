import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lerDados, paraLinhas } from "../scripts/lib/dados";
import { semear } from "../scripts/lib/semear";
import {
  prepararUsuarios,
  restaurarPerfis,
  type UsuarioDeTeste,
} from "../scripts/lib/usuarios";
import { type BancoEmMemoria, criarBancoEmMemoria } from "./apoio/banco-em-memoria";

/** Quem avalia pode mexer em tudo com o admin de teste: `--recarregar` precisa desfazer. */

const USUARIOS: UsuarioDeTeste[] = [
  {
    email: "Vendedor@example.com",
    senha: "senha-do-vendedor",
    perfil: {
      nome: "Vendedor de teste",
      papel: "vendedor",
      base_id: "ligados-internos",
      whatsapp: "11987654321",
    },
  },
  {
    email: "admin@example.com",
    senha: "senha-do-admin",
    perfil: { nome: "Admin de teste", papel: "admin", base_id: null, whatsapp: null },
  },
];
const linhas = paraLinhas(lerDados());

let b: BancoEmMemoria;
let senhas: Record<string, string>;
/** O login do Supabase, com as senhas à vista. */
const login = {
  createUser: vi.fn(async ({ email, password }: { email: string; password: string }) => {
    const id = randomUUID();
    await b.banco.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
    senhas[id] = password;
    return { data: { user: { id } }, error: null };
  }),
  updateUserById: vi.fn(async (id: string, { password }: { password: string }) => {
    senhas[id] = password;
    return { data: { user: { id } }, error: null };
  }),
};
type Login = Parameters<typeof prepararUsuarios>[0];

const preparar = (opcoes?: { restaurar: boolean }) =>
  prepararUsuarios(login as unknown as Login, b.banco, USUARIOS, opcoes);
/** O mesmo que `npm run seed -- --recarregar`. */
async function recarregar() {
  await restaurarPerfis(b.banco, USUARIOS, linhas.bases);
  await preparar({ restaurar: true });
  await semear(b.banco, linhas, { recarregar: true });
}
const acessos = async () => {
  const { rows } = await b.banco.query<{ id: string }>(
    "select p.*, u.email from public.perfis p join auth.users u on u.id = p.id order by u.email",
  );
  return rows.map(({ id, ...resto }) => ({ ...resto, senha: senhas[id] }));
};

beforeEach(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  b = await criarBancoEmMemoria();
  senhas = {};
  // Os do apoio não têm e-mail: ficam só os de teste.
  await preparar();
  await b.banco.query(
    "delete from public.perfis where id in (select id from auth.users where email is null)",
  );
}, 60_000);
afterEach(() => vi.restoreAllMocks());

describe("seed --recarregar", () => {
  it("devolve senha, papel, base, WhatsApp, nome e acesso, mesmo com a base trocada e excluída", async () => {
    const antes = await acessos();
    expect(antes).toHaveLength(2);

    await b.banco.query(`
      insert into public.bases (id, nome, publico) values ('base-nova', 'Base nova', 'interno');
      update public.perfis set base_id = 'base-nova', nome = 'Outro', whatsapp = null, ativo = false
        where papel = 'vendedor';
      delete from public.bases where id = 'ligados-internos';
    `);
    for (const id of Object.keys(senhas)) senhas[id] = "trocada";
    expect(await acessos()).not.toEqual(antes);

    await recarregar();
    expect(await acessos()).toEqual(antes);
    const { rows } = await b.banco.query("select 1 from public.bases where id = 'base-nova'");
    expect(rows).toHaveLength(0);
  });

  it("desfaz a troca de papéis entre os dois sem ficar sem administrador", async () => {
    const antes = await acessos();
    await b.banco.query("update public.perfis set papel = 'admin' where papel = 'vendedor'");
    await b.banco.query(`
      update public.perfis set papel = 'vendedor', base_id = 'ligados-071', ativo = false
      where id = (select id from auth.users where email = 'admin@example.com')
    `);
    await recarregar();
    expect(await acessos()).toEqual(antes);
  });

  it("com uma base nova em uso por uma negociação, recusa a configuração mas devolve os acessos", async () => {
    const antes = await acessos();
    for (const id of Object.keys(senhas)) senhas[id] = "trocada";
    await b.banco.query(`
      insert into public.bases (id, nome, publico) values ('base-nova', 'Base nova', 'interno');
      insert into public.negociacoes (vendedor_id, base_id, cliente_nome, cliente_celular, tipo,
        marca, modelo, valor_fipe_centavos)
      select id, 'base-nova', 'Cliente', '11987654321', 'carro', 'Fiat', 'Uno', 1
        from public.perfis where papel = 'vendedor';
      update public.adicionais set preco_centavos = 1 where id = 'vidros_75';
    `);
    await expect(recarregar()).rejects.toThrow(/foreign key/);
    expect(await acessos()).toEqual(antes);
    const { rows } = await b.banco.query<{ p: number }>(
      "select preco_centavos as p from public.adicionais where id = 'vidros_75'",
    );
    expect(Number(rows[0].p)).toBe(1);
  });

  it("sem --recarregar, mantém a senha e o perfil de quem já existe", async () => {
    for (const id of Object.keys(senhas)) senhas[id] = "trocada";
    await b.banco.query("update public.perfis set nome = 'Outro' where papel = 'vendedor'");
    const antes = await acessos();
    await preparar();
    expect(await acessos()).toEqual(antes);
  });
});
