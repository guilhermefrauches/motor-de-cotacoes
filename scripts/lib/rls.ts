import { randomUUID } from "node:crypto";
import type { Banco } from "./banco";

const CONFIG_EDITAVEL = [
  "regionais",
  "regional_ufs",
  "bases",
  "base_regionais",
  "servicos",
  "adicionais",
  "adicional_conflitos",
  "planos",
  "plano_regionais",
  "plano_servicos",
  "plano_adicionais",
  "tabelas_preco",
  "faixas",
  "faixa_mensalidades",
];
const CONFIG_IMPORTADA = ["categorias", "listas_veiculos", "lista_marcas"];

type Usuario = "vendedor A" | "vendedor B" | "admin" | "desativado";
type Quem = Usuario | "anônimo" | "servidor" | "dono";
type Espera = "passa" | "bloqueia";
type Tentativa = [espera: Espera, descricao: string, sql: string];

export interface Celula {
  dados: string;
  perfil: string;
  regra: string;
  falhas: string[];
}

/**
 * Confere cada célula da tabela de acesso. Roda tudo em uma transação desfeita no final:
 * como cotação gravada não pode ser apagada, é o único jeito de não deixar lixo no banco.
 */
export async function verificarRls(banco: Banco): Promise<Celula[]> {
  const celulas: Celula[] = [];
  await banco.query("begin");
  try {
    const c = await prepararCenario(banco);

    /** Executa como o perfil e desfaz. Devolve as linhas alcançadas ou o código do erro. */
    const tentar = async (quem: Quem, sql: string): Promise<{ linhas: number; erro?: string }> => {
      await banco.query("savepoint tentativa");
      try {
        if (quem !== "dono") {
          const papel =
            quem === "anônimo" ? "anon" : quem === "servidor" ? "service_role" : "authenticated";
          const sub = papel === "authenticated" ? c.ids[quem as Usuario] : undefined;
          await banco.query("select set_config('request.jwt.claims', $1, true)", [
            JSON.stringify({ sub, role: papel }),
          ]);
          await banco.query(`set local role ${papel}`);
        }
        const r = await banco.query(sql);
        return { linhas: Math.max(r.rowCount ?? 0, r.rows.length) };
      } catch (erro) {
        return { linhas: 0, erro: (erro as { code?: string }).code ?? "sem código" };
      } finally {
        await banco.query("rollback to savepoint tentativa");
      }
    };

    const conferir = async (
      dados: string,
      quem: Quem,
      regra: string,
      tentativas: Tentativa[],
    ): Promise<void> => {
      const falhas: string[] = [];
      for (const [espera, descricao, sql] of tentativas) {
        const obtido = interpretar(await tentar(quem, sql));
        if (obtido !== espera) falhas.push(`${descricao}: esperava "${espera}", veio "${obtido}"`);
      }
      celulas.push({ dados, perfil: quem, regra, falhas });
    };

    const ler = (tabelas: string[], espera: Espera): Tentativa[] =>
      tabelas.map((t) => [espera, `ler ${t}`, `select * from public.${t}`]);
    const escrever = (tabelas: string[], espera: Espera): Tentativa[] =>
      tabelas.flatMap((t): Tentativa[] => {
        const coluna = c.primeiraColuna[t];
        return [
          [espera, `criar em ${t}`, `insert into public.${t} select * from public.${t} limit 1`],
          [espera, `editar ${t}`, `update public.${t} set ${coluna} = ${coluna}`],
          [espera, `apagar de ${t}`, `delete from public.${t}`],
        ];
      });

    // Configuração, preços e veículos
    const configuracao = "Configuração e preços";
    await conferir(configuracao, "anônimo", "nada", [
      ...ler(CONFIG_EDITAVEL, "bloqueia"),
      ...escrever(CONFIG_EDITAVEL, "bloqueia"),
    ]);
    for (const quem of ["vendedor A", "vendedor B"] as const) {
      await conferir(configuracao, quem, "só lê", [
        ...ler(CONFIG_EDITAVEL, "passa"),
        ...escrever(CONFIG_EDITAVEL, "bloqueia"),
      ]);
    }
    await conferir(configuracao, "admin", "lê e escreve", [
      ...ler(CONFIG_EDITAVEL, "passa"),
      ...escrever(CONFIG_EDITAVEL, "passa"),
    ]);

    for (const quem of ["anônimo", "vendedor A", "vendedor B", "admin"] as const) {
      const le = quem !== "anônimo";
      await conferir("Categorias e listas", quem, le ? "só lê" : "nada", [
        ...ler(CONFIG_IMPORTADA, le ? "passa" : "bloqueia"),
        ...escrever(CONFIG_IMPORTADA, "bloqueia"),
      ]);
    }

    // Funções que gravam a configuração
    for (const [quem, espera] of [
      ["anônimo", "bloqueia"],
      ["vendedor A", "bloqueia"],
      ["vendedor B", "bloqueia"],
      ["desativado", "bloqueia"],
      ["admin", "passa"],
    ] as const) {
      await conferir(
        "Salvar configuração",
        quem,
        espera === "passa" ? "salva" : "nada",
        Object.entries(PAYLOADS).map(([funcao, payload]): Tentativa => [
          espera,
          funcao,
          `select public.${funcao}('${JSON.stringify(payload)}'::jsonb)`,
        ]),
      );
    }
    await conferir("Catálogo de uma vez", "anônimo", "nada", [
      ["bloqueia", "ler_catalogo", "select public.ler_catalogo('FIAT')"],
    ]);

    // Perfis
    const lerPerfil = (quem: Usuario) =>
      `select id from public.perfis where id = '${c.ids[quem]}'`;
    const promover = (quem: Usuario) =>
      `update public.perfis set papel = 'admin' where id = '${c.ids[quem]}'`;
    const criarPerfil = `insert into public.perfis (id, nome, papel) values ('${c.semPerfil}', 'X', 'admin')`;
    await conferir("Perfis", "anônimo", "nada", [
      ["bloqueia", "ler perfis", "select * from public.perfis"],
      ["bloqueia", "criar perfil", criarPerfil],
      ["bloqueia", "editar perfil", promover("vendedor A")],
    ]);
    for (const [quem, outro] of PARES) {
      await conferir("Perfis", quem, "lê o próprio", [
        ["passa", "ler o próprio", lerPerfil(quem)],
        ["bloqueia", "ler o de outro", lerPerfil(outro)],
        ["bloqueia", "ler o do admin", lerPerfil("admin")],
        ["bloqueia", "virar admin", promover(quem)],
        ["bloqueia", "trocar de base", `update public.perfis set base_id = '${c.outraBase}'`],
        ["bloqueia", "criar perfil", criarPerfil],
      ]);
    }
    await conferir("Perfis", "admin", "lê todos e edita", [
      ["passa", "ler o do vendedor A", lerPerfil("vendedor A")],
      ["passa", "editar o do vendedor A", promover("vendedor A")],
      ["passa", "criar perfil", criarPerfil],
      [
        "bloqueia",
        "apagar perfil",
        `delete from public.perfis where id = '${c.ids["vendedor A"]}'`,
      ],
    ]);
    await conferir("Perfis", "dono", "sempre sobra um admin ativo", [
      ["bloqueia", "desativar todos", "update public.perfis set ativo = false"],
      [
        "bloqueia",
        "rebaixar todos",
        `update public.perfis set papel = 'vendedor', base_id = '${c.base}'`,
      ],
    ]);

    // Negociações
    const criar = (dono: Usuario, base: string) =>
      `insert into public.negociacoes
         (vendedor_id, base_id, cliente_nome, cliente_celular, tipo, marca, modelo, valor_fipe_centavos)
       values ('${c.ids[dono]}', '${base}', 'Teste', '11999999999', 'carro', 'X', 'Y', 1)`;
    const lerNeg = (id: string) => `select id from public.negociacoes where id = '${id}'`;
    const moverNeg = (id: string) =>
      `update public.negociacoes set etapa = 'perdida', motivo_perda = 'preco' where id = '${id}'`;
    const minhaEAlheia = (quem: "vendedor A" | "vendedor B") =>
      quem === "vendedor A" ? [c.A, c.B] : [c.B, c.A];

    await conferir("Negociações", "anônimo", "nada", [
      ["bloqueia", "ler", "select * from public.negociacoes"],
      ["bloqueia", "criar", criar("vendedor A", c.base)],
      ["bloqueia", "editar", moverNeg(c.A.negociacao)],
    ]);
    for (const [quem, outro] of PARES) {
      const [minha, alheia] = minhaEAlheia(quem);
      await conferir("Negociações", quem, "lê, cria e edita as suas", [
        ["passa", "ler a sua", lerNeg(minha.negociacao)],
        ["bloqueia", "ler a de outro", lerNeg(alheia.negociacao)],
        ["passa", "criar a sua", criar(quem, c.base)],
        ["bloqueia", "criar em nome de outro", criar(outro, c.base)],
        ["bloqueia", "criar em outra base", criar(quem, c.outraBase)],
        ["passa", "editar a sua", moverNeg(minha.negociacao)],
        ["bloqueia", "editar a de outro", moverNeg(alheia.negociacao)],
        [
          "bloqueia",
          "transferir a sua",
          `update public.negociacoes set vendedor_id = '${c.ids[outro]}' where id = '${minha.negociacao}'`,
        ],
        [
          "bloqueia",
          "apagar a sua",
          `delete from public.negociacoes where id = '${minha.negociacao}'`,
        ],
      ]);
    }
    await conferir("Negociações", "admin", "lê e edita todas", [
      ["passa", "ler a de A", lerNeg(c.A.negociacao)],
      ["passa", "ler a de B", lerNeg(c.B.negociacao)],
      ["passa", "editar a de A", moverNeg(c.A.negociacao)],
      ["passa", "editar a de B", moverNeg(c.B.negociacao)],
      ["passa", "criar em qualquer base", criar("admin", c.outraBase)],
      ["bloqueia", "criar em nome de outro", criar("vendedor A", c.base)],
    ]);

    // Cotações e propostas
    const gravar = (negociacao: string, quem: Usuario) =>
      `select * from public.gravar_cotacao(
         '${negociacao}', '${c.ids[quem]}', 'ok', '{}', null, 'x', 1, 1, '2026-12-31')`;
    const inserirCotacao = `insert into public.cotacoes
         (numero, negociacao_id, vendedor_id, status, motivo, retrato)
       values (999999999, '${c.A.negociacao}', '${c.ids["vendedor A"]}', 'fora_da_tabela', 'x', '{}')`;
    const alterarCotacao = "update public.cotacoes set mensalidade_final_centavos = 1";
    const apagarCotacao = "delete from public.cotacoes";
    const lerCot = (id: string) => `select id from public.cotacoes where id = '${id}'`;
    const lerProp = (id: string) => `select id from public.propostas where cotacao_id = '${id}'`;
    const semEscreverCotacao: Tentativa[] = [
      ["bloqueia", "inserir direto", inserirCotacao],
      ["bloqueia", "gravar pela função", gravar(c.A.negociacao, "vendedor A")],
      ["bloqueia", "alterar", alterarCotacao],
      ["bloqueia", "apagar", apagarCotacao],
    ];
    const semEscreverProposta: Tentativa[] = [
      ["bloqueia", "inserir", `insert into public.propostas (cotacao_id) values ('${c.A.cotacao}')`],
      ["bloqueia", "alterar", "update public.propostas set token = 'x'"],
      ["bloqueia", "apagar", "delete from public.propostas"],
    ];

    for (const [dados, lerUma, semEscrever] of [
      ["Cotações", lerCot, semEscreverCotacao],
      ["Propostas", lerProp, semEscreverProposta],
    ] as const) {
      await conferir(dados, "anônimo", "nada", [
        ["bloqueia", "ler", lerUma(c.A.cotacao)],
        ...semEscrever,
      ]);
      for (const [quem] of PARES) {
        const [minha, alheia] = minhaEAlheia(quem);
        await conferir(dados, quem, "lê as suas", [
          ["passa", "ler a sua", lerUma(minha.cotacao)],
          ["bloqueia", "ler a de outro", lerUma(alheia.cotacao)],
          ...semEscrever,
        ]);
      }
      await conferir(dados, "admin", "lê todas", [
        ["passa", "ler a de A", lerUma(c.A.cotacao)],
        ["passa", "ler a de B", lerUma(c.B.cotacao)],
        ...semEscrever,
      ]);
    }

    // Além da tabela: usuário desativado, chave de serviço e imutabilidade
    await conferir("Tudo", "desativado", "só o próprio perfil", [
      ["passa", "ler o próprio perfil", lerPerfil("desativado")],
      ...ler([...CONFIG_EDITAVEL, ...CONFIG_IMPORTADA], "bloqueia"),
      ["bloqueia", "ler a própria negociação", lerNeg(c.D.negociacao)],
      ["bloqueia", "editar a própria negociação", moverNeg(c.D.negociacao)],
      ["bloqueia", "ler a própria cotação", lerCot(c.D.cotacao)],
      ["bloqueia", "ler a própria proposta", lerProp(c.D.cotacao)],
      ["bloqueia", "criar negociação", criar("desativado", c.base)],
    ]);
    await conferir("Cotações", "servidor", "grava só pela função", [
      ["passa", "gravar pela função", gravar(c.A.negociacao, "vendedor A")],
      ["bloqueia", "gravar na negociação de outro", gravar(c.A.negociacao, "vendedor B")],
      ["bloqueia", "gravar como desativado", gravar(c.D.negociacao, "desativado")],
      ["bloqueia", "inserir direto", inserirCotacao],
      ["bloqueia", "alterar", alterarCotacao],
      ["bloqueia", "apagar", apagarCotacao],
    ]);
    await conferir("Cotações", "dono", "imutável até para o dono do banco", [
      ["bloqueia", "alterar", alterarCotacao],
      ["bloqueia", "apagar", apagarCotacao],
      ["bloqueia", "truncar", "truncate public.cotacoes cascade"],
    ]);
  } finally {
    await banco.query("rollback");
  }
  return celulas;
}

/** Conteúdo válido para cada função, para que uma recusa só possa vir do acesso. */
const PAYLOADS = {
  salvar_regional: { id: "rls-teste", nova: true, nome: "X", ufs: [] },
  salvar_base: { id: "rls-teste", nova: true, nome: "X", publico: "interno", regionais: [] },
  salvar_adicional: {
    id: "rls-teste",
    nova: true,
    nome: "X",
    preco_centavos: 1,
    conflita_com: [],
    aplicar_nos_planos: true,
  },
  salvar_plano: {
    id: "rls-teste",
    nova: true,
    nome: "X",
    descricao: "",
    tipo_veiculo: "carro",
    ordem: 9,
    regionais: [],
  },
  // Sem regional: passa do acesso e para na restrição da tabela (23xxx).
  salvar_tabela_preco: {
    id: "rls-teste",
    nova: true,
    nome: "X",
    vigente_de: "2030-01-01",
    adesao_padrao_centavos: 0,
    faixas: [],
  },
};

const PARES = [
  ["vendedor A", "vendedor B"],
  ["vendedor B", "vendedor A"],
] as const;

/**
 * 42501 = sem privilégio ou barrado pelo RLS. P0001 = trigger de imutabilidade.
 * 23xxx = passou pelo RLS e parou em uma restrição da tabela, ou seja, tinha acesso.
 */
function interpretar({ linhas, erro }: { linhas: number; erro?: string }): string {
  if (!erro) return linhas > 0 ? "passa" : "bloqueia";
  if (erro === "42501" || erro === "P0001") return "bloqueia";
  return erro.startsWith("23") ? "passa" : `erro ${erro}`;
}

async function prepararCenario(banco: Banco) {
  const { rows: bases } = await banco.query<{ id: string }>(
    "select id from public.bases order by id limit 2",
  );
  if (bases.length < 2) throw new Error("Banco sem configuração. Rode npm run seed antes.");
  const [base, outraBase] = bases.map((b) => b.id);

  const ids: Record<Usuario, string> = {
    "vendedor A": randomUUID(),
    "vendedor B": randomUUID(),
    admin: randomUUID(),
    desativado: randomUUID(),
  };
  const semPerfil = randomUUID();
  for (const id of [...Object.values(ids), semPerfil]) {
    await banco.query("insert into auth.users (id, email) values ($1, $2)", [
      id,
      `rls-${id}@teste.invalid`,
    ]);
  }
  await banco.query(
    `insert into public.perfis (id, nome, papel, base_id) values
       ($1, 'A', 'vendedor', $5), ($2, 'B', 'vendedor', $5),
       ($3, 'Admin', 'admin', null), ($4, 'Desativado', 'vendedor', $5)`,
    [ids["vendedor A"], ids["vendedor B"], ids.admin, ids.desativado, base],
  );
  // Hoje não há conflitos cadastrados; sem uma linha, a leitura não teria o que mostrar.
  await banco.query(
    `insert into public.adicional_conflitos
     select min(id collate "C"), max(id collate "C") from public.adicionais
     on conflict do nothing`,
  );

  const negociar = async (vendedor: string) => {
    const { rows: n } = await banco.query<{ id: string }>(
      `insert into public.negociacoes
         (vendedor_id, base_id, cliente_nome, cliente_celular, tipo, marca, modelo, valor_fipe_centavos)
       values ($1, $2, 'Teste', '11999999999', 'carro', 'X', 'Y', 1) returning id`,
      [vendedor, base],
    );
    const { rows: g } = await banco.query<{ cotacao_id: string }>(
      "select * from public.gravar_cotacao($1, $2, 'ok', '{}', null, 'principal', 1, 1, '2026-12-31')",
      [n[0].id, vendedor],
    );
    return { negociacao: n[0].id, cotacao: g[0].cotacao_id };
  };
  const A = await negociar(ids["vendedor A"]);
  const B = await negociar(ids["vendedor B"]);
  // Primeiro vende, depois é desativado: assim há dados dele para tentar ler.
  const D = await negociar(ids.desativado);
  await banco.query("update public.perfis set ativo = false where id = $1", [ids.desativado]);

  const { rows: colunas } = await banco.query<{ table_name: string; column_name: string }>(
    `select table_name::text, column_name::text from information_schema.columns
     where table_schema = 'public' and ordinal_position = 1`,
  );
  const primeiraColuna = Object.fromEntries(colunas.map((l) => [l.table_name, l.column_name]));

  return { ids, semPerfil, base, outraBase, A, B, D, primeiraColuna };
}

/** Imprime uma linha por célula e devolve quantas falharam. */
export function imprimirCelulas(celulas: Celula[]): number {
  for (const { dados, perfil, regra, falhas } of celulas) {
    console.log(
      `${falhas.length ? "FALHOU" : "OK    "} ${dados.padEnd(22)} ${perfil.padEnd(11)} ${regra}`,
    );
    for (const falha of falhas) console.log(`         - ${falha}`);
  }
  return celulas.filter((c) => c.falhas.length > 0).length;
}
