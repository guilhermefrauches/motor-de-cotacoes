/** Textos para a tela e leitura do que a pessoa digita. Funções puras. */

const FUSO = "America/Sao_Paulo";
const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2 });

/** Ano que a FIPE usa para carro zero-quilômetro. */
export const ANO_ZERO_KM = 32000;

export function formatarDinheiro(centavos: number): string {
  return real.format(centavos / 100);
}

/** Sem o "R$", para dentro de um campo. */
export function formatarValor(centavos: number): string {
  return decimal.format(centavos / 100);
}

/**
 * Lê um valor em reais e devolve centavos, ou null se não der para entender.
 * Aceita "82569", "82.569", "82.569,00", "R$ 82.569,5" e "82569.50". Só usa inteiros.
 */
export function lerDinheiro(texto: string): number | null {
  const limpo = texto.replace(/R\$|\s/g, "");
  const partes =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(limpo) ?? /^(\d+)\.(\d{1,2})$/.exec(limpo);
  if (!partes) return null;
  const centavos =
    Number(partes[1].replaceAll(".", "")) * 100 + Number((partes[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** "2026-12-22" vira "22/12/2026", sem passar por fuso. */
export function formatarData(data: string): string {
  return data.slice(0, 10).split("-").reverse().join("/");
}

export function formatarDataHora(instante: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(instante))
    .replace(", ", " às ");
}

/** O dia de hoje no Brasil, AAAA-MM-DD. O servidor roda em UTC e viraria o dia às 21h. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

/** O instante em que o dia começa no Brasil, que não tem mais horário de verão. */
export function inicioDoDiaEmSaoPaulo(dia: string): string {
  return new Date(`${dia}T00:00:00-03:00`).toISOString();
}

/** "Quarta-feira, 16 de dezembro" */
export function formatarDiaPorExtenso(instante: Date): string {
  const texto = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(instante);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Só os dígitos, com DDD e sem o 55 do Brasil. */
export function limparCelular(texto: string): string {
  const digitos = texto.replace(/\D/g, "");
  return digitos.length > 11 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
}

/** Formata também o número pela metade, enquanto a pessoa digita. */
export function formatarCelular(texto: string): string {
  const d = limparCelular(texto).slice(0, 11);
  if (d.length <= 2) return d;
  const corte = d.length > 10 ? 7 : 6;
  const fim = d.slice(corte);
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}${fim && `-${fim}`}`;
}

export function limparPlaca(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Placa antiga leva hífen (ABC-1234); a do Mercosul, não (ABC1D23). */
export function formatarPlaca(texto: string): string {
  const placa = limparPlaca(texto);
  return /^[A-Z]{3}\d{4}$/.test(placa) ? `${placa.slice(0, 3)}-${placa.slice(3)}` : placa;
}

export function formatarAno(ano: number): string {
  return ano === ANO_ZERO_KM ? "Zero km" : String(ano);
}
