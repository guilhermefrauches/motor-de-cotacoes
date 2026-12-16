"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { RespostaDaConfiguracao } from "@/app/(app)/configuracao/acoes";
import { useAvisoAoSair } from "@/components/formulario/use-aviso-ao-sair";
import type { Erros } from "@/lib/configuracao/regras";

/**
 * Dados do formulário, envio e erros. Quando dá certo, quase toda ação leva para a lista, então
 * só volta resposta com erro.
 */
export function useSalvar<T>(
  inicial: T,
  /** null: deu certo e a tela continua aberta. */
  acao: (dados: T) => Promise<RespostaDaConfiguracao | null>,
) {
  const [dados, setDados] = useState(inicial);
  const [mudou, setMudou] = useState(false);
  const [resposta, setResposta] = useState<RespostaDaConfiguracao | null>(null);
  const [salvando, iniciar] = useTransition();
  useAvisoAoSair(mudou && !salvando, "Sair sem salvar? As mudanças serão perdidas.");

  return {
    dados,
    erros: (resposta?.campos ?? {}) as Erros,
    resposta,
    salvando,
    mudar(novos: Partial<T> | ((antes: T) => T)) {
      setMudou(true);
      setResposta(null);
      setDados((antes) =>
        typeof novos === "function" ? novos(antes) : { ...antes, ...novos },
      );
    },
    recusar: setResposta,
    enviar() {
      setResposta(null);
      iniciar(async () => {
        try {
          const falha = await acao(dados);
          setResposta(falha);
          if (!falha) setMudou(false);
        } catch (erro) {
          // O redirecionamento para a lista também chega aqui.
          unstable_rethrow(erro);
          setResposta({ erro: "Não foi possível salvar. Confira sua conexão e tente de novo." });
        }
      });
    },
  };
}
