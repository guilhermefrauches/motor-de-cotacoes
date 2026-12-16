// R17: divisão com meio centavo pra cima, só com inteiros (sem float).
// Vale para numerador >= 0 e divisor > 0.
export function dividirMeioParaCima(numerador: number, divisor: number): number {
  const resto = numerador % divisor;
  const quociente = (numerador - resto) / divisor; // divisão exata
  return resto * 2 >= divisor ? quociente + 1 : quociente;
}

export function ehCentavosValido(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && (valor as number) >= 0;
}
