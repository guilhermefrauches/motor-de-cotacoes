import { normalizar } from "@/lib/motor/normalizar";

const MAXIMO = 60;

/**
 * Acha pelo texto, em qualquer ordem e sem ligar para acento, pontuação ou maiúscula:
 * "polo 1.0" encontra "Polo Track 1.0 Flex 12V". Quem começa com a primeira palavra vem antes.
 */
export function filtrar<T extends { nome: string }>(
  opcoes: T[],
  texto: string,
  maximo = MAXIMO,
): { visiveis: T[]; total: number } {
  const palavras = texto.split(/\s+/).map(normalizar).filter(Boolean);
  const achados = opcoes
    .map((opcao) => ({ opcao, nome: normalizar(opcao.nome) }))
    .filter(({ nome }) => palavras.every((p) => nome.includes(p)));
  if (palavras.length > 0) {
    const ordem = ({ nome }: { nome: string }) => (nome.startsWith(palavras[0]) ? 0 : 1);
    achados.sort((a, b) => ordem(a) - ordem(b));
  }
  return { visiveis: achados.slice(0, maximo).map((a) => a.opcao), total: achados.length };
}
