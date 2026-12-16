"use client";

import { CircleAlert, LoaderCircle, Trash2 } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { excluirCadastro, type RespostaDaConfiguracao } from "@/app/(app)/configuracao/acoes";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** Erro geral, "Salvar" e, para o que já existe, "Excluir". */
export function Rodape({
  resposta,
  salvando,
  children,
}: {
  resposta: RespostaDaConfiguracao | null;
  salvando: boolean;
  children?: React.ReactNode;
}) {
  const botoes = useRef<HTMLDivElement>(null);
  // Quem toca em "Salvar" está no fim da tela: o campo com erro pode estar longe dali.
  useEffect(() => {
    if (!resposta?.campos) return;
    const campo = botoes.current?.closest("form")?.querySelector<HTMLElement>("[aria-invalid=true]");
    campo?.focus();
  }, [resposta]);

  return (
    <>
      {resposta && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{resposta.erro}</AlertDescription>
        </Alert>
      )}
      <div
        ref={botoes}
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <Button type="submit" size="lg" disabled={salvando}>
          {salvando && <LoaderCircle aria-hidden="true" className="animate-spin" />}
          {salvando ? "Salvando" : "Salvar"}
        </Button>
        {children}
      </div>
    </>
  );
}

/** Pergunta antes. Se estiver em uso, diz por quem em vez de oferecer o botão. */
export function Excluir({
  cadastro,
  id,
  nome,
  motivoParaNao,
  consequencia = "Não dá para desfazer. As cotações já geradas não mudam.",
}: {
  cadastro: Parameters<typeof excluirCadastro>[0];
  id: string;
  nome: string;
  motivoParaNao: string | null;
  consequencia?: string;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [excluindo, iniciar] = useTransition();

  if (motivoParaNao) {
    return <p className="text-sm text-muted-foreground sm:max-w-md sm:text-right">{motivoParaNao}</p>;
  }

  function excluir() {
    setErro(null);
    iniciar(async () => {
      try {
        setErro((await excluirCadastro(cadastro, id)).erro);
      } catch (falha) {
        unstable_rethrow(falha);
        setErro("Não foi possível excluir. Confira sua conexão e tente de novo.");
      }
    });
  }

  return (
    <Dialog onOpenChange={() => setErro(null)}>
      <DialogTrigger asChild>
        <Button type="button" variant="destructive">
          <Trash2 aria-hidden="true" />
          Excluir
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg font-semibold text-noite">Excluir {nome}?</DialogTitle>
          <DialogDescription className="text-base">{consequencia}</DialogDescription>
        </DialogHeader>
        {erro && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}
        <div className="grid grid-cols-2 gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancelar
            </Button>
          </DialogClose>
          <Button type="button" variant="destructive" disabled={excluindo} onClick={excluir}>
            {excluindo && <LoaderCircle aria-hidden="true" className="animate-spin" />}
            Excluir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
