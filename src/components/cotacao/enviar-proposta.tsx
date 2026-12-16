"use client";

import { CircleCheck, Copy, ExternalLink, MessageCircle } from "lucide-react";
import { useState } from "react";
import { marcarEnviada } from "@/app/(app)/cotacoes/acoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatarDataHora } from "@/lib/formato";

export function EnviarProposta({
  cotacaoId,
  link,
  whatsapp,
  enviadaEm,
}: {
  cotacaoId: string;
  link: string;
  /** Conversa com o cliente, já com a mensagem. */
  whatsapp: string;
  enviadaEm: string | null;
}) {
  const [envio, setEnvio] = useState(enviadaEm);
  const [copia, setCopia] = useState<"pronta" | "feita" | "falhou">("pronta");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopia("feita");
      setTimeout(() => setCopia("pronta"), 2500);
    } catch {
      setCopia("falhou");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Button asChild className="max-sm:w-full">
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={async () =>
              setEnvio((await marcarEnviada(cotacaoId).catch(() => null)) ?? envio)
            }
          >
            <MessageCircle aria-hidden="true" />
            Enviar no WhatsApp
          </a>
        </Button>
        <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={copiar}>
          {copia === "feita" ? <CircleCheck aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span role="status">{copia === "feita" ? "Link copiado" : "Copiar link"}</span>
        </Button>
        <Button asChild variant="outline" className="flex-1 sm:flex-none">
          <a href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" />
            Abrir proposta
          </a>
        </Button>
      </div>
      {copia === "falhou" && (
        <label className="mt-3 block text-sm">
          O navegador não deixou copiar. Copie daqui:
          <Input readOnly value={link} onFocus={(e) => e.target.select()} className="mt-1.5" />
        </label>
      )}
      <p className="mt-2 text-sm text-muted-foreground">
        {envio
          ? `WhatsApp aberto para envio em ${formatarDataHora(envio)}.`
          : "O cliente abre sem login, no celular ou no computador."}
      </p>
    </div>
  );
}
