// R7: tira acento, passa pra maiúscula e apaga tudo que não for letra ou número.
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}
