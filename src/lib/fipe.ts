import type { TipoVeiculo } from "@/lib/motor";
import { ANO_ZERO_KM, lerDinheiro } from "./formato";

/**
 * Tabela FIPE, consultada pelo navegador: o limite de 500 chamadas por dia é por IP, e
 * pelo servidor todos os vendedores dividiriam o mesmo. O que já veio fica guardado por
 * um dia, então repetir um veículo não gasta cota.
 */

const ENDERECO = "https://fipe.parallelum.com.br/api/v2";
const ESPERA_MS = 8_000;
const VALIDADE_MS = 24 * 60 * 60 * 1000;
const PREFIXO = "fipe:";

const CAMINHOS: Record<TipoVeiculo, string> = {
  carro: "cars",
  moto: "motorcycles",
  caminhao: "trucks",
};

export interface ItemFipe {
  code: string;
  name: string;
}

export interface PrecoFipe {
  valor_centavos: number;
  ano_modelo: number;
  /** "dezembro de 2026" */
  referencia: string;
}

/** A FIPE não respondeu, recusou ou mandou algo que não dá para usar. */
export class ErroFipe extends Error {}

export function listarMarcas(tipo: TipoVeiculo): Promise<ItemFipe[]> {
  return buscarLista(`${CAMINHOS[tipo]}/brands`);
}

export function listarModelos(tipo: TipoVeiculo, marca: string): Promise<ItemFipe[]> {
  return buscarLista(`${CAMINHOS[tipo]}/brands/${marca}/models`);
}

export async function listarAnos(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
): Promise<ItemFipe[]> {
  const anos = await buscarLista(`${CAMINHOS[tipo]}/brands/${marca}/models/${modelo}/years`);
  return anos
    .map((a) => ({ ...a, name: a.name.replace(String(ANO_ZERO_KM), "Zero km") }))
    .sort((a, b) => anoDoCodigo(b.code) - anoDoCodigo(a.code)); // Zero km e os mais novos primeiro.
}

export async function buscarPreco(
  tipo: TipoVeiculo,
  marca: string,
  modelo: string,
  ano: string,
): Promise<PrecoFipe> {
  return buscar(`${CAMINHOS[tipo]}/brands/${marca}/models/${modelo}/years/${ano}`, lerPreco);
}

/** "2022-5" é o ano 2022, combustível 5. */
export function anoDoCodigo(codigo: string): number {
  return Number.parseInt(codigo, 10);
}

export function lerPreco(corpo: unknown): PrecoFipe | null {
  const { price, modelYear, referenceMonth } = (corpo ?? {}) as Record<string, unknown>;
  const valor = typeof price === "string" ? lerDinheiro(price) : null;
  if (!valor || !Number.isInteger(modelYear)) return null;
  return {
    valor_centavos: valor,
    ano_modelo: modelYear as number,
    referencia: typeof referenceMonth === "string" ? referenceMonth.trim() : "",
  };
}

function lerLista(corpo: unknown): ItemFipe[] | null {
  if (!Array.isArray(corpo) || corpo.length === 0) return null;
  return corpo.map((item) => ({ code: String(item.code), name: String(item.name).trim() }));
}

function buscarLista(caminho: string): Promise<ItemFipe[]> {
  return buscar(caminho, lerLista);
}

async function buscar<T>(caminho: string, ler: (corpo: unknown) => T | null): Promise<T> {
  const guardado = ler(lerGuardado(caminho));
  if (guardado) return guardado;

  let corpo: unknown;
  try {
    const resposta = await fetch(`${ENDERECO}/${caminho}`, {
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    corpo = await resposta.json();
  } catch (causa) {
    throw new ErroFipe("A FIPE não respondeu", { cause: causa });
  }

  const dados = ler(corpo);
  if (!dados) throw new ErroFipe("A FIPE respondeu em um formato inesperado");
  guardar(caminho, corpo);
  return dados;
}

// O armazenamento pode faltar (aba anônima de alguns navegadores) ou estar cheio.
// Sem ele a busca funciona igual, só gasta mais cota.
function lerGuardado(caminho: string): unknown {
  try {
    const { em, corpo } = JSON.parse(localStorage.getItem(PREFIXO + caminho) ?? "{}");
    return Date.now() - em < VALIDADE_MS ? corpo : null;
  } catch {
    return null;
  }
}

function guardar(caminho: string, corpo: unknown): void {
  const texto = JSON.stringify({ em: Date.now(), corpo });
  try {
    localStorage.setItem(PREFIXO + caminho, texto);
  } catch {
    try {
      for (const chave of Object.keys(localStorage)) {
        if (chave.startsWith(PREFIXO)) localStorage.removeItem(chave);
      }
      localStorage.setItem(PREFIXO + caminho, texto);
    } catch {
      // Segue sem guardar.
    }
  }
}
