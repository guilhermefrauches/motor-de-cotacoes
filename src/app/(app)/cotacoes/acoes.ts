"use server";

import { redirect } from "next/navigation";
import { carregarCatalogo } from "@/lib/catalogo";
import {
  conferirEscolhas,
  type Escolhas,
  montarEntrada,
  resumirResultado,
} from "@/lib/cotacao/escolhas";
import { montarRetrato } from "@/lib/cotacao/retrato";
import { lerCotacao } from "@/lib/cotacoes";
import { hojeEmSaoPaulo } from "@/lib/formato";
import { cotar, MENSAGENS_ERRO } from "@/lib/motor";
import { lerNegociacao } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";
import { clienteDeServico } from "@/lib/supabase/servico";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

export interface RespostaAoGerar {
  erro: string;
  /** A tela está com preços antigos e precisa ler de novo. */
  atualizar?: boolean;
}

/**
 * Refaz a conta do zero, com o veículo e os preços do banco, e grava o retrato (R26).
 * Do navegador só valem as escolhas do vendedor; `resumo` serve para comparar.
 */
export async function gerarCotacao(
  negociacaoId: string,
  escolhasDaTela: Escolhas,
  resumo: string,
): Promise<RespostaAoGerar> {
  const usuario = await exigirUsuario();
  const negociacao = await lerNegociacao(String(negociacaoId));
  if (!negociacao) return { erro: "Essa negociação não existe mais ou é de outro vendedor." };

  const escolhas = conferirEscolhas(escolhasDaTela);
  if (!escolhas) return { erro: "Confira o cupom, os adicionais e a adesão." };

  const data = hojeEmSaoPaulo();
  const catalogo = await carregarCatalogo(await clienteDoUsuario(), { marca: negociacao.marca });
  const resultado = cotar(montarEntrada(negociacao, data, escolhas), catalogo, {
    detalhado: true,
  });

  if (resumirResultado(resultado) !== resumo) {
    return {
      erro: "Os preços ou os dados do veículo foram atualizados. Confira os valores e gere de novo.",
      atualizar: true,
    };
  }
  if (resultado.status === "erro") return { erro: `${MENSAGENS_ERRO[resultado.codigo]}.` };

  const escolhido =
    resultado.status === "ok" ? resultado.planos.find((p) => p.selecionado) : undefined;
  if (resultado.status === "ok" && !escolhido) return { erro: "Escolha um plano." };

  const { data: gravada, error } = await clienteDeServico()
    .rpc("gravar_cotacao", {
      p_negociacao_id: negociacao.id,
      p_vendedor_id: usuario.id,
      p_status: resultado.status,
      p_retrato: montarRetrato({
        negociacao,
        data,
        cupom_pct: escolhas.cupom_pct,
        resultado,
        catalogo,
        cotadoPor: usuario,
      }),
      ...(resultado.status === "ok"
        ? {
            p_plano_id: escolhido?.plano,
            p_mensalidade_final_centavos: escolhido?.mensalidade_final_centavos,
            p_adesao_final_centavos: escolhido?.adesao_final_centavos,
            p_valida_ate: resultado.valida_ate,
          }
        : { p_motivo: resultado.motivo }),
    })
    .single<{ cotacao_id: string }>();
  if (error) {
    console.error("Falha ao gravar a cotação:", error.code, error.message);
    return { erro: "Não foi possível gerar a cotação agora. Tente de novo." };
  }

  redirect(`/cotacoes/${gravada.cotacao_id}`);
}

/** Anota o envio e devolve quando foi, ou null se não deu para anotar. */
export async function marcarEnviada(cotacaoId: string): Promise<string | null> {
  await exigirUsuario();
  // A leitura sob RLS decide se a pessoa pode; a gravação usa a chave de serviço.
  const cotacao = await lerCotacao(String(cotacaoId));
  if (!cotacao) return null;

  const enviada_em = new Date().toISOString();
  const { error } = await clienteDeServico()
    .from("propostas")
    .update({ enviada_em })
    .eq("cotacao_id", cotacao.id);
  if (error) {
    console.error("Falha ao marcar a proposta como enviada:", error.code, error.message);
    return null;
  }
  return enviada_em;
}
