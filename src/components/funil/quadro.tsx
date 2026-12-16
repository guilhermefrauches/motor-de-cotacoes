"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { MoverEtapa } from "@/components/negociacao/mover";
import { Button } from "@/components/ui/button";
import { formatarDinheiro, formatarPlaca } from "@/lib/formato";
import type { NegociacaoNoFunil } from "@/lib/negociacoes-do-funil";
import { ETAPAS, type Etapa, MOTIVOS_DA_PERDA } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

const ORDEM = Object.keys(ETAPAS) as Etapa[];
const POR_VEZ = 20;

/** No celular, uma etapa por vez. No computador, as cinco lado a lado. */
export function Quadro({
  negociacoes,
  comVendedor,
  etapaInicial,
}: {
  negociacoes: NegociacaoNoFunil[];
  comVendedor: boolean;
  etapaInicial: Etapa;
}) {
  const [ativa, setAtiva] = useState(etapaInicial);
  const [aviso, setAviso] = useState("");
  const refAviso = useRef<HTMLParagraphElement>(null);

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2 md:hidden" role="group" aria-label="Etapa">
        {ORDEM.map((etapa) => (
          <button
            key={etapa}
            type="button"
            aria-pressed={etapa === ativa}
            onClick={() => setAtiva(etapa)}
            className={cn(
              "flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 text-[0.9375rem] font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              etapa === ativa ? "border-noite bg-noite text-white" : "bg-card",
            )}
          >
            {ETAPAS[etapa]}
            <span className={etapa === ativa ? "text-white/75" : "text-muted-foreground"}>
              {negociacoes.filter((n) => n.etapa === etapa).length}
            </span>
          </button>
        ))}
      </div>
      {/* Recebe o foco depois de mover: o botão tocado vai embora junto com o cartão. */}
      <p
        ref={refAviso}
        role="status"
        tabIndex={-1}
        className={cn("font-semibold text-sucesso outline-none", aviso && "mt-4")}
      >
        {aviso}
      </p>
      <div className="mt-4 md:grid md:auto-cols-[minmax(11rem,1fr)] md:grid-flow-col md:items-start md:gap-3 md:overflow-x-auto md:pb-4">
        {ORDEM.map((etapa) => (
          <Coluna
            key={etapa}
            etapa={etapa}
            negociacoes={negociacoes.filter((n) => n.etapa === etapa)}
            comVendedor={comVendedor}
            className={cn(etapa !== ativa && "max-md:hidden")}
            aoMover={(cliente, destino) => {
              setAviso(`${cliente} foi para ${ETAPAS[destino]}.`);
              refAviso.current?.focus();
            }}
          />
        ))}
      </div>
    </>
  );
}

function Coluna({
  etapa,
  negociacoes,
  comVendedor,
  className,
  aoMover,
}: {
  etapa: Etapa;
  negociacoes: NegociacaoNoFunil[];
  comVendedor: boolean;
  className?: string;
  aoMover: (cliente: string, destino: Etapa) => void;
}) {
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const faltam = negociacoes.length - mostrar;
  return (
    <section
      aria-label={ETAPAS[etapa]}
      className={cn("min-w-0 md:rounded-xl md:bg-muted md:p-2", className)}
    >
      <h2 className="flex items-center justify-between px-1 pt-1 pb-3 font-semibold text-noite max-md:hidden">
        {ETAPAS[etapa]}
        <span className="text-sm text-muted-foreground">{negociacoes.length}</span>
      </h2>
      {negociacoes.length === 0 && (
        <p className="px-1 py-2 text-muted-foreground">Nenhuma negociação nesta etapa.</p>
      )}
      <ul className="grid gap-3 md:gap-2">
        {negociacoes.slice(0, mostrar).map((n) => (
          <li key={n.id} className="relative min-w-0 rounded-xl border bg-card p-4 md:p-3">
            {/* O link cobre o cartão; o botão fica por cima. */}
            <Link
              href={`/negociacoes/${n.id}`}
              className="block rounded-md font-semibold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              <span className="line-clamp-2 break-words">{n.cliente_nome}</span>
            </Link>
            <p className="line-clamp-2 text-muted-foreground md:text-sm">
              {n.marca} {n.modelo}
              {n.placa && `, ${formatarPlaca(n.placa)}`}
            </p>
            <p className="mt-1 md:text-sm">
              <Valor cotacao={n.cotacoes[0]} />
            </p>
            {n.motivo_perda && (
              <p className="mt-1 break-words text-destructive md:text-sm">
                {n.motivo_perda === "outro" ? n.perda_detalhe : MOTIVOS_DA_PERDA[n.motivo_perda]}
              </p>
            )}
            {comVendedor && n.vendedor && (
              <p className="mt-1 truncate text-sm text-muted-foreground">{n.vendedor.nome}</p>
            )}
            <MoverEtapa
              id={n.id}
              cliente={n.cliente_nome}
              etapa={n.etapa}
              aoMover={(destino) => aoMover(n.cliente_nome, destino)}
              className="relative mt-3 w-full"
            />
          </li>
        ))}
      </ul>
      {faltam > 0 && (
        <Button
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => setMostrar((m) => m + POR_VEZ)}
        >
          Mostrar mais {Math.min(faltam, POR_VEZ)}
        </Button>
      )}
    </section>
  );
}

function Valor({ cotacao }: { cotacao?: NegociacaoNoFunil["cotacoes"][number] }) {
  if (!cotacao) return <span className="text-muted-foreground">Sem cotação</span>;
  if (cotacao.mensalidade_final_centavos === null) return "Fora da tabela";
  return (
    <>
      <span className="font-semibold">{formatarDinheiro(cotacao.mensalidade_final_centavos)}</span>{" "}
      por mês
    </>
  );
}
