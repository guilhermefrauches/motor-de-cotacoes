import { createInterface } from "node:readline/promises";
import { carregarAmbiente, executar } from "./lib/ambiente";
import { comBanco } from "./lib/banco";
import { contarOperacao, limparOperacao } from "./lib/limpar";

const CONFIRMACAO = "APAGAR TUDO";

executar(async () => {
  carregarAmbiente();
  await comBanco(async (banco) => {
    const antes = await contarOperacao(banco);
    console.log("Isto apaga para sempre, no banco do .env.local:");
    console.log(`  ${antes.propostas} propostas (os links enviados param de abrir)`);
    console.log(`  ${antes.cotacoes} cotações, e a numeração volta ao 1`);
    console.log(`  ${antes.negociacoes} negociações`);
    console.log("Configuração e usuários ficam como estão.\n");

    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    const resposta = await terminal.question(`Para continuar, digite ${CONFIRMACAO}: `);
    terminal.close();
    if (resposta.trim() !== CONFIRMACAO) {
      console.log("Cancelado. Nada foi apagado.");
      return;
    }

    await limparOperacao(banco);
    console.log("Limpo. A próxima cotação será a nº 1.");
  });
});
