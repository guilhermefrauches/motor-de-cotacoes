import { normalizar } from "./normalizar";
import type { Categoria, ListaDeVeiculos } from "./tipos";

export interface VeiculoEncontrado {
  categoria: string;
  ano_minimo: number | null;
}

interface Candidato extends VeiculoEncontrado {
  desempate: number;
  /** Tamanho da família normalizada; versão exata vale infinito. */
  peso: number;
}

/**
 * Procura o veículo na lista da tabela escolhida.
 * `categorias` já vem filtrada pelo tipo do veículo (R5).
 */
export function encontrarVeiculo(
  marca: string,
  modelo: string,
  categorias: Categoria[],
  lista: ListaDeVeiculos,
): VeiculoEncontrado | null {
  // R7: entrada e lista são normalizadas do mesmo jeito.
  const marcaBuscada = normalizar(marca);
  const modeloBuscado = normalizar(modelo);
  if (!marcaBuscada || !modeloBuscado) return null;

  let melhor: Candidato | null = null;

  for (const categoria of categorias) {
    for (const item of lista[categoria.id] ?? []) {
      // R8: só na marca do veículo.
      if (normalizar(item.marca) !== marcaBuscada) continue;

      const peso = pesoDoModelo(modeloBuscado, item.versoes, item.familias);
      if (peso === 0) continue;

      const candidato: Candidato = {
        categoria: categoria.id,
        ano_minimo: item.ano_minimo,
        desempate: categoria.desempate,
        peso,
      };
      if (!melhor || venceDe(candidato, melhor)) melhor = candidato;
    }
  }

  return melhor && { categoria: melhor.categoria, ano_minimo: melhor.ano_minimo };
}

// R8.1: versão igual vence qualquer família. R8.2: entre famílias, vence a mais longa.
function pesoDoModelo(modelo: string, versoes: string[], familias: string[]): number {
  if (versoes.some((versao) => normalizar(versao) === modelo)) return Infinity;

  let maior = 0;
  for (const familia of familias) {
    const prefixo = normalizar(familia);
    if (prefixo.length > maior && modelo.startsWith(prefixo)) maior = prefixo.length;
  }
  return maior;
}

// R8.3: no empate entre categorias, vence a de menor `desempate`.
function venceDe(a: Candidato, b: Candidato): boolean {
  return a.peso === b.peso ? a.desempate < b.desempate : a.peso > b.peso;
}
