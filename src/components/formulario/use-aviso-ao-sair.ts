"use client";

import { useEffect } from "react";

/**
 * Pergunta antes de perder o que não foi salvo: ao fechar a aba, recarregar ou tocar em um
 * link do app. Voltar pelo navegador não precisa, porque o Next guarda a tela como estava.
 */
export function useAvisoAoSair(ativo: boolean, pergunta: string): void {
  useEffect(() => {
    if (!ativo) return;

    const aoFechar = (e: BeforeUnloadEvent) => e.preventDefault();
    const aoTocar = (e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.origin !== location.origin) return;
      if (!window.confirm(pergunta)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", aoFechar);
    document.addEventListener("click", aoTocar, { capture: true });
    return () => {
      window.removeEventListener("beforeunload", aoFechar);
      document.removeEventListener("click", aoTocar, { capture: true });
    };
  }, [ativo, pergunta]);
}
