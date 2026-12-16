import type { Catalogo, Entrada } from "@/lib/motor";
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
