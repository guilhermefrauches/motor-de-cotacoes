import { existsSync } from "node:fs";

/** Carrega o .env.local, se existir. Variáveis já definidas no terminal têm prioridade. */
export function carregarAmbiente(): void {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
}

export function exigir(nome: string): string {
  const valor = process.env[nome]?.trim();
  if (!valor) throw new Error(`Falta ${nome} no .env.local (veja o .env.example).`);
  return valor;
}

/**
 * Roda o script e mostra só a mensagem do erro. O objeto completo pode trazer a
 * DATABASE_URL, com a senha.
 */
export function executar(script: () => Promise<void>): void {
  script().catch((erro: unknown) => {
    console.error(`\nERRO: ${erro instanceof Error ? erro.message : "falha desconhecida"}`);
    process.exitCode = 1;
  });
}
