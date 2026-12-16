"use client";

import { ArrowRightLeft, ChevronRight, CircleAlert, LoaderCircle } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { moverEtapa } from "@/app/(app)/negociacoes/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DETALHE_MAXIMO, type Movimento } from "@/lib/funil";
import { ETAPAS, type Etapa, MOTIVOS_DA_PERDA, type MotivoDaPerda } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

/** Troca a etapa por toque ou teclado, sem arrastar. Perdida pergunta o motivo antes. */
export function MoverEtapa({
  id,
  cliente,
  etapa,
  aoMover,
  className,
}: {
  id: string;
  cliente: string;
  etapa: Etapa;
  aoMover?: (etapa: Etapa) => void;
  className?: string;
}) {
  const campoId = useId();
  const [aberto, setAberto] = useState(false);
  const [perdendo, setPerdendo] = useState(false);
  const [motivo, setMotivo] = useState<MotivoDaPerda | null>(null);
  const [detalhe, setDetalhe] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [destino, setDestino] = useState<Etapa | null>(null);
  const [movendo, iniciar] = useTransition();

  function abrir(abre: boolean) {
    setAberto(abre);
    if (!abre) return;
    setPerdendo(false);
    setMotivo(null);
    setDetalhe("");
    setErro(null);
  }

  function mover(movimento: Movimento) {
    setErro(null);
    setDestino(movimento.etapa);
    iniciar(async () => {
      const falha = await moverEtapa(id, movimento).catch(
        () => "Não foi possível mover. Confira sua conexão e tente de novo.",
      );
      if (falha) return setErro(falha);
      setAberto(false);
      aoMover?.(movimento.etapa);
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={abrir}>
      <DialogTrigger asChild>
        <Button variant="outline" className={className} aria-label={`Mover ${cliente} de etapa`}>
          <ArrowRightLeft aria-hidden="true" />
          Mover
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto text-base">
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg font-semibold text-noite">
            {perdendo ? "Por que foi perdida?" : "Mover para qual etapa?"}
          </DialogTitle>
          <DialogDescription>
            {cliente}. Etapa atual: {ETAPAS[etapa]}.
          </DialogDescription>
        </DialogHeader>
        {erro && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}
        {perdendo ? (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              mover({ etapa: "perdida", motivo, detalhe });
            }}
          >
            <div role="radiogroup" aria-label="Motivo da perda" className="grid gap-1">
              {(Object.keys(MOTIVOS_DA_PERDA) as MotivoDaPerda[]).map((m) => (
                <label
                  key={m}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    motivo === m ? "border-noite bg-muted font-semibold" : "hover:bg-muted/50",
                  )}
                >
                  <input
                    type="radio"
                    name={`${campoId}-motivo`}
                    className="size-4 accent-noite"
                    checked={motivo === m}
                    onChange={() => setMotivo(m)}
                  />
                  {MOTIVOS_DA_PERDA[m]}
                </label>
              ))}
            </div>
            <Campo
              id={`${campoId}-detalhe`}
              rotulo={motivo === "outro" ? "Qual foi o motivo?" : "Detalhe (opcional)"}
            >
              <Input
                {...ajuda(`${campoId}-detalhe`, {})}
                value={detalhe}
                onChange={(e) => setDetalhe(e.target.value)}
                maxLength={DETALHE_MAXIMO}
                autoComplete="off"
              />
            </Campo>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" onClick={() => setPerdendo(false)}>
                Voltar
              </Button>
              <Button type="submit" disabled={movendo}>
                {movendo && <LoaderCircle aria-hidden="true" className="animate-spin" />}
                Marcar perdida
              </Button>
            </div>
          </form>
        ) : (
          <ul className="grid gap-2">
            {(Object.keys(ETAPAS) as Etapa[])
              .filter((e) => e !== etapa)
              .map((e) => (
                <li key={e}>
                  <Button
                    variant="outline"
                    className="h-12 w-full justify-between text-base md:h-12 md:text-base"
                    disabled={movendo}
                    onClick={() => (e === "perdida" ? setPerdendo(true) : mover({ etapa: e }))}
                  >
                    {ETAPAS[e]}
                    {movendo && destino === e ? (
                      <LoaderCircle aria-hidden="true" className="animate-spin" />
                    ) : (
                      <ChevronRight aria-hidden="true" />
                    )}
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
