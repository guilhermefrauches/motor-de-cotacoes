import { createClient } from "@supabase/supabase-js";
import { carregarAmbiente, executar, exigir } from "./lib/ambiente";
import { comBanco } from "./lib/banco";
import { imprimirCelulas, verificarRls, type Celula } from "./lib/rls";

executar(async () => {
  carregarAmbiente();
  console.log("Policies, direto no Postgres (tudo desfeito no final)\n");
  const noBanco = await comBanco(verificarRls);
  let falhas = imprimirCelulas(noBanco);

  console.log("\nAPI do Supabase, com a chave pública\n");
  const pelaApi = await verificarApi();
  falhas += imprimirCelulas(pelaApi);

  const total = noBanco.length + pelaApi.length;
  console.log(`\n${total - falhas} de ${total} OK`);
  if (falhas) process.exitCode = 1;
});

/** O mesmo caminho do navegador: confirma que a API respeita o que foi conferido no banco. */
async function verificarApi(): Promise<Celula[]> {
  const url = exigir("NEXT_PUBLIC_SUPABASE_URL");
  const chave = exigir("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  const novoCliente = () =>
    createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const celulas: Celula[] = [];
  const registrar = (dados: string, perfil: string, regra: string, falhas: string[]) =>
    celulas.push({ dados, perfil, regra, falhas });

  const anonimo = novoCliente();
  const vazou: string[] = [];
  for (const tabela of ["regionais", "faixas", "perfis", "negociacoes", "cotacoes", "propostas"]) {
    const { data, error } = await anonimo.from(tabela).select("*").limit(1);
    // Só conta como bloqueio a recusa do Postgres; erro de rede ou de chave não prova nada.
    if (error?.code !== "42501") {
      vazou.push(`${tabela}: ${error?.message ?? `respondeu ${data?.length} linhas`}`);
    }
  }
  registrar("Tabelas", "anônimo", "nada", vazou);

  const resposta = await fetch(new URL("/auth/v1/settings", url), { headers: { apikey: chave } });
  const ajustes = (await resposta.json()) as { disable_signup?: boolean };
  registrar(
    "Cadastro público",
    "anônimo",
    "desligado",
    ajustes.disable_signup === true
      ? []
      : ["está ligado: desligue 'Allow new users to sign up' em Authentication, no painel"],
  );

  for (const papel of ["vendedor", "admin"] as const) {
    const cliente = novoCliente();
    const { error } = await cliente.auth.signInWithPassword({
      email: exigir(`SEED_${papel.toUpperCase()}_EMAIL`),
      password: exigir(`SEED_${papel.toUpperCase()}_SENHA`),
    });
    if (error) {
      registrar("Login e leitura", papel, "entra", [error.message]);
      continue;
    }
    const perfis = await cliente.from("perfis").select("papel");
    const regionais = await cliente.from("regionais").select("id");
    const gravacao = await cliente.rpc("gravar_cotacao", {
      p_negociacao_id: "00000000-0000-0000-0000-000000000000",
      p_vendedor_id: "00000000-0000-0000-0000-000000000000",
      p_status: "ok",
      p_retrato: {},
    });
    const problemas: string[] = [];
    if (!perfis.data?.some((p) => p.papel === papel)) problemas.push("não leu o próprio perfil");
    if (papel === "vendedor" && perfis.data?.length !== 1) problemas.push("leu perfil de outro");
    if (!regionais.data?.length) problemas.push("não leu a configuração");
    if (gravacao.error?.code !== "42501") problemas.push("gravar_cotacao não foi bloqueada");
    registrar("Login e leitura", papel, "entra, lê e não grava cotação direto", problemas);
  }
  return celulas;
}
