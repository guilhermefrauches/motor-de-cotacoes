import { carregarAmbiente, executar } from "./lib/ambiente";
import { comBanco } from "./lib/banco";
import { migrar } from "./lib/migrar";

executar(async () => {
  carregarAmbiente();
  const novas = await comBanco(migrar);
  console.log(novas.length ? `Aplicadas:\n  ${novas.join("\n  ")}` : "Nada a aplicar.");
});
