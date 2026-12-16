import { z } from "zod";
import type { Catalogo, Entrada, ResultadoDetalhado } from "@/lib/motor";
import type { Negociacao } from "@/lib/negociacoes";

/** O que o vendedor decide na tela. O resto vem da negociação e do catálogo. */
export interface Escolhas {
  plano: string | null;
  /** Adicionais marcados, por plano. */
  adicionais: Record<string, string[]>;
  /** Adesão combinada em centavos, por plano. */
  adesoes: Record<string, number>;
  cupom_pct: number | null;
}

export const SEM_ESCOLHAS: Escolhas = { plano: null, adicionais: {}, adesoes: {}, cupom_pct: null };

type Veiculo = Pick<
  Negociacao,
  "base_id" | "uf" | "tipo" | "marca" | "modelo" | "ano_modelo" | "valor_fipe_centavos"
>;

/** A mesma montagem na tela e no servidor, para os dois chegarem ao mesmo total. */
export function montarEntrada(n: Veiculo, data: string, escolhas: Escolhas): Entrada {
  return {
    data,
    base: n.base_id,
    uf: n.uf,
    tipo: n.tipo,
    marca: n.marca,
    modelo: n.modelo,
    ano_modelo: n.ano_modelo,
    valor_fipe_centavos: n.valor_fipe_centavos,
    ...escolhas,
  };
}

/**
 * Marca ou desmarca um adicional. Ao marcar, tira os que não podem ir junto (R21) e diz quais,
 * para o vendedor não precisar descobrir a combinação proibida.
 */
export function alternarAdicional(
  marcados: string[],
  id: string,
  adicionais: Catalogo["adicionais"],
): { marcados: string[]; retirados: string[] } {
  if (marcados.includes(id)) return { marcados: marcados.filter((m) => m !== id), retirados: [] };

  const conflita = (a: string, b: string) =>
    !!adicionais.find((x) => x.id === a)?.conflita_com.includes(b);
  const retirados = marcados.filter((m) => conflita(id, m) || conflita(m, id));
  return { marcados: [...marcados.filter((m) => !retirados.includes(m)), id], retirados };
}

/**
 * Resumo do que está na tela. O servidor refaz a conta e compara os dois: se um preço, um serviço
 * ou um adicional mudou nesse meio-tempo, nada é gravado, para a proposta não sair diferente do
 * que o vendedor viu. Serve só para comparar, nenhum valor daqui é usado.
 */
export function resumirResultado(r: ResultadoDetalhado): string {
  if (r.status === "erro") return r.codigo;
  if (r.status === "fora_da_tabela") return [r.motivo, r.teto_centavos, r.cobre_desde].join(":");
  return [
    r.participacao.valor_centavos,
    ...r.planos.flatMap((p) => [
      p.plano,
      p.selecionado,
      p.mensalidade_final_centavos,
      p.adesao_final_centavos,
      p.nome,
      p.descricao,
      ...p.servicos,
      ...p.adicionais.flatMap((a) => [a.nome, a.preco_centavos]),
    ]),
  ].join(":");
}

const ADESAO_MAXIMA = 1_000_000_000; // R$ 10 milhões: acima disso é erro de digitação.

const esquema = z.object({
  plano: z.string().nullable(),
  adicionais: z.record(z.string(), z.array(z.string())),
  adesoes: z.record(z.string(), z.number().int().min(0).max(ADESAO_MAXIMA)),
  cupom_pct: z.number().nullable(),
});

/** Null quando o que chegou não tem o formato da tela. */
export function conferirEscolhas(escolhas: unknown): Escolhas | null {
  return esquema.safeParse(escolhas).data ?? null;
}
