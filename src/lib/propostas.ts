import "server-only";
import type { Retrato } from "./cotacao/retrato";
import { hojeEmSaoPaulo } from "./formato";
import { montarPropostaPublica, type PropostaPublica } from "./proposta";
import { clienteDeServico } from "./supabase/servico";
import { clienteDoUsuario } from "./supabase/servidor";

/** A proposta pelo link, sem login: quem tem o token pode ver. */
export async function lerPropostaPublica(token: string): Promise<PropostaPublica | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const { data, error } = await clienteDeServico()
    .from("propostas")
    .select(
      `cotacao:cotacoes(numero, criada_em, retrato,
         negociacao:negociacoes(vendedor:perfis(nome, whatsapp)))`,
    )
    .eq("token", token)
    .maybeSingle<{
      cotacao: {
        numero: number;
        criada_em: string;
        retrato: Retrato;
        negociacao: { vendedor: { nome: string; whatsapp: string | null } };
      };
    }>();
  if (error) throw new Error(`Falha ao ler a proposta: ${error.message}`);
  return (
    data && montarPropostaPublica(data.cotacao, data.cotacao.negociacao.vendedor, hojeEmSaoPaulo())
  );
}

export interface Envio {
  token: string;
  enviada_em: string | null;
}

/** Sob RLS. Null quando a cotação não tem proposta. */
export async function lerEnvio(cotacaoId: string): Promise<Envio | null> {
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("propostas")
    .select("token, enviada_em")
    .eq("cotacao_id", cotacaoId)
    .maybeSingle<Envio>();
  if (error) throw new Error(`Falha ao ler a proposta: ${error.message}`);
  return data;
}

/** O vendedor da negociação não tem WhatsApp no perfil? Um vendedor só lê o próprio perfil. */
export async function vendedorSemWhatsApp(negociacaoId: string): Promise<boolean> {
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("negociacoes")
    .select("vendedor:perfis(whatsapp)")
    .eq("id", negociacaoId)
    .maybeSingle<{ vendedor: { whatsapp: string | null } | null }>();
  if (error) throw new Error(`Falha ao ler o vendedor: ${error.message}`);
  return !data?.vendedor?.whatsapp;
}
