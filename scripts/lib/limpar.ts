import { emTransacao, type Banco } from "./banco";

export interface Operacao {
  propostas: number;
  cotacoes: number;
  negociacoes: number;
}

export async function contarOperacao(banco: Banco): Promise<Operacao> {
  const { rows } = await banco.query<Operacao>(
    `select (select count(*)::int from public.propostas) as propostas,
            (select count(*)::int from public.cotacoes) as cotacoes,
            (select count(*)::int from public.negociacoes) as negociacoes`,
  );
  return rows[0];
}

/**
 * Apaga propostas, cotações e negociações e reinicia a numeração. Não toca na configuração
 * nem nos perfis. É o único lugar que desliga a trava de cotações, e só o dono do banco
 * consegue. Tudo em uma transação: se algo falhar, a trava volta e nada é apagado.
 */
export async function limparOperacao(banco: Banco): Promise<void> {
  await emTransacao(banco, async () => {
    // O lock impede que uma cotação seja gravada no meio da limpeza.
    await banco.query(
      "lock table public.negociacoes, public.cotacoes, public.propostas in access exclusive mode",
    );
    await banco.query("alter table public.cotacoes disable trigger cotacoes_imutaveis");
    await banco.query("delete from public.propostas");
    await banco.query("delete from public.cotacoes");
    await banco.query("delete from public.negociacoes");
    // restart participa da transação; setval não participaria.
    await banco.query("alter sequence public.cotacoes_numero_seq restart with 1");
    await banco.query("alter table public.cotacoes enable trigger cotacoes_imutaveis");

    const { rows } = await banco.query<{ ativos: number }>(
      `select count(*)::int as ativos from pg_trigger
       where tgrelid = 'public.cotacoes'::regclass and not tgisinternal and tgenabled = 'O'`,
    );
    if (rows[0].ativos !== 2) throw new Error("A trava de cotações não foi religada.");
  });
}
