import type { Linhas, NomeTabela } from "@/lib/catalogo";
import { emTransacao, type Banco } from "./banco";

/** Cadastros com id próprio. Negociações e perfis apontam para eles, então são atualizados. */
const CADASTROS = [
  "regionais",
  "bases",
  "categorias",
  "servicos",
  "adicionais",
  "planos",
] as const satisfies readonly NomeTabela[];

/** O resto é apagado e gravado de novo. Na ordem de gravação; apaga-se na ordem inversa. */
const DEPENDENTES = [
  "regional_ufs",
  "base_regionais",
  "adicional_conflitos",
  "plano_regionais",
  "plano_servicos",
  "plano_adicionais",
  "listas_veiculos",
  "lista_marcas",
  "tabelas_preco",
  "faixas",
  "faixa_mensalidades",
] as const satisfies readonly NomeTabela[];

/**
 * Grava a configuração em uma transação. As chaves estrangeiras conferem as referências:
 * se algo não existir, nada é gravado. Não toca em negociações nem em cotações.
 */
export async function semear(
  banco: Banco,
  linhas: Linhas,
  { recarregar = false } = {},
): Promise<Record<NomeTabela, number>> {
  return emTransacao(banco, async () => {
    const { rows } = await banco.query("select 1 from public.regionais limit 1");
    if (rows.length > 0 && !recarregar) throw new ConfiguracaoJaCarregada();

    for (const tabela of [...DEPENDENTES].reverse()) {
      await banco.query(`delete from public.${tabela}`);
    }
    for (const tabela of CADASTROS) {
      await banco.query(`delete from public.${tabela} where not (id = any($1))`, [
        linhas[tabela].map((l) => l.id),
      ]);
      await gravar(banco, tabela, linhas[tabela], true);
    }
    for (const tabela of DEPENDENTES) await gravar(banco, tabela, linhas[tabela]);

    const contagens = {} as Record<NomeTabela, number>;
    for (const tabela of [...CADASTROS, ...DEPENDENTES]) {
      const { rows: total } = await banco.query<{ n: number }>(
        `select count(*)::int as n from public.${tabela}`,
      );
      contagens[tabela] = total[0].n;
      if (total[0].n !== linhas[tabela].length) {
        throw new Error(
          `${tabela}: esperava ${linhas[tabela].length} linhas, gravou ${total[0].n}.`,
        );
      }
    }
    return contagens;
  });
}

export class ConfiguracaoJaCarregada extends Error {
  constructor() {
    super(
      "A configuração já está carregada e foi mantida. Para refazer e perder as edições: npm run seed -- --recarregar",
    );
  }
}

async function gravar(
  banco: Banco,
  tabela: NomeTabela,
  linhas: object[],
  atualizar = false,
): Promise<void> {
  if (linhas.length === 0) return;
  // Nomes de tabela e coluna vêm do código, nunca do arquivo.
  const colunas = Object.keys(linhas[0]);
  const conflito = atualizar
    ? `on conflict (id) do update set ${colunas.map((c) => `${c} = excluded.${c}`).join(", ")}`
    : "";
  await banco.query(
    `insert into public.${tabela} (${colunas.join(", ")})
     select ${colunas.join(", ")} from jsonb_populate_recordset(null::public.${tabela}, $1::jsonb)
     ${conflito}`,
    [JSON.stringify(linhas)],
  );
}
