"use client";

import { Trash2, TriangleAlert } from "lucide-react";
import { useId } from "react";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { FaixaEditada } from "@/lib/configuracao/tabela";
import { cn } from "@/lib/utils";

interface PlanoDaFaixa {
  id: string;
  nome: string;
  /** Se o plano atende a regional da tabela. Sem isso, o preço não aparece na cotação (R12). */
  atende: boolean;
}

/** No computador, uma linha de tabela. No celular, um cartão com os nomes dos campos. */
const colunas = (planos: PlanoDaFaixa[]) =>
  ({
    "--colunas": `1fr 1fr repeat(${planos.length}, 1fr) 10.5rem 1fr 4.5rem 2.5rem`,
  }) as React.CSSProperties;

export function CabecalhoDasFaixas({ planos }: { planos: PlanoDaFaixa[] }) {
  return (
    <div
      aria-hidden="true"
      style={colunas(planos)}
      className="mt-5 hidden gap-2 text-sm font-semibold text-muted-foreground lg:grid lg:grid-cols-(--colunas) lg:items-end"
    >
      <span>FIPE de</span>
      <span>FIPE até</span>
      {planos.map((p) => (
        <span key={p.id}>
          {p.nome}
          {!p.atende && <span className="block font-normal">não atende a regional</span>}
        </span>
      ))}
      <span>Participação</span>
      <span>Adesão própria</span>
      <span>Rastreador</span>
      <span />
    </div>
  );
}

export function LinhaDaFaixa({
  numero,
  faixa,
  planos,
  erro,
  aviso,
  aoMudar,
  aoMudarFim,
  aoTirar,
}: {
  numero: number;
  faixa: FaixaEditada;
  planos: PlanoDaFaixa[];
  erro: (campo: string) => string | undefined;
  aviso?: string;
  aoMudar: (novos: Partial<FaixaEditada>) => void;
  aoMudarFim: (fim: number | null) => void;
  aoTirar: () => void;
}) {
  const id = useId();
  const fixa = faixa.participacao_tipo === "fixa";
  return (
    <li
      aria-label={`Faixa ${numero}`}
      className="rounded-lg border p-3 lg:border-0 lg:border-b lg:px-0 lg:pt-0 lg:pb-2"
    >
      <div
        style={colunas(planos)}
        className="grid grid-cols-2 items-start gap-3 lg:grid-cols-(--colunas) lg:gap-2"
      >
        <Celula id={`${id}-de`} rotulo="FIPE de" erro={erro("fipe_de_centavos")}>
          <CampoDinheiro
            id={`${id}-de`}
            unidade=""
            aria-invalid={!!erro("fipe_de_centavos") || undefined}
            valor={faixa.fipe_de_centavos}
            aoMudar={(v) => aoMudar({ fipe_de_centavos: v })}
          />
        </Celula>
        <Celula id={`${id}-ate`} rotulo="FIPE até" erro={erro("fipe_ate_centavos")}>
          <CampoDinheiro
            id={`${id}-ate`}
            unidade=""
            aria-invalid={!!erro("fipe_ate_centavos") || undefined}
            valor={faixa.fipe_ate_centavos}
            aoMudar={aoMudarFim}
          />
        </Celula>
        {planos.map((p) => (
          <Celula
            key={p.id}
            id={`${id}-${p.id}`}
            rotulo={`${p.nome}, por mês`}
            erro={erro(`mensalidades.${p.id}`)}
          >
            <CampoDinheiro
              id={`${id}-${p.id}`}
              unidade=""
              acusarIlegivel
              placeholder="Sem preço"
              aria-invalid={!!erro(`mensalidades.${p.id}`) || undefined}
              valor={faixa.mensalidades[p.id] ?? null}
              aoMudar={(v) => aoMudar({ mensalidades: { ...faixa.mensalidades, [p.id]: v } })}
            />
          </Celula>
        ))}
        <Celula
          id={`${id}-participacao`}
          rotulo="Participação"
          erro={erro("participacao") ?? erro("participacao_bps") ?? erro("participacao_centavos")}
          className="max-lg:col-span-2"
        >
          <div className="flex gap-1">
            <NativeSelect
              aria-label="Participação em reais ou percentual"
              className="w-18 shrink-0"
              value={faixa.participacao_tipo}
              onChange={(e) =>
                aoMudar({ participacao_tipo: e.target.value as FaixaEditada["participacao_tipo"] })
              }
            >
              <NativeSelectOption value="fixa">R$</NativeSelectOption>
              <NativeSelectOption value="percentual">%</NativeSelectOption>
            </NativeSelect>
            <CampoDinheiro
              // Trocar a unidade não pode reaproveitar o texto que estava sendo digitado.
              key={faixa.participacao_tipo}
              id={`${id}-participacao`}
              unidade=""
              aria-invalid={
                !!(erro("participacao") ?? erro("participacao_bps") ?? erro("participacao_centavos")) ||
                undefined
              }
              valor={fixa ? faixa.participacao_centavos : faixa.participacao_bps}
              aoMudar={(v) => aoMudar(fixa ? { participacao_centavos: v } : { participacao_bps: v })}
            />
          </div>
        </Celula>
        <Celula id={`${id}-adesao`} rotulo="Adesão própria"
          erro={erro("adesao_centavos")}
          className="max-lg:col-span-2"
        >
          <CampoDinheiro
            id={`${id}-adesao`}
            unidade=""
            acusarIlegivel
            placeholder="Padrão"
            aria-invalid={!!erro("adesao_centavos") || undefined}
            valor={faixa.adesao_centavos}
            aoMudar={(v) => aoMudar({ adesao_centavos: v })}
          />
        </Celula>
        <div className="flex items-end justify-between gap-2 max-lg:col-span-2 lg:contents">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 lg:min-h-10 lg:justify-center">
            <input
              type="checkbox"
              className="size-5 accent-noite"
              checked={faixa.cobra_rastreador}
              onChange={(e) => aoMudar({ cobra_rastreador: e.target.checked })}
            />
            <span className="lg:sr-only">Rastreador</span>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Tirar a faixa ${numero}`}
            title="Tirar a faixa"
            className="text-destructive"
            onClick={aoTirar}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>
      {aviso && (
        <p className="mt-2 flex items-start gap-2 text-sm">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {aviso}
        </p>
      )}
    </li>
  );
}

function Celula({
  id,
  rotulo,
  erro,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  erro?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1", className)}>
      <Label htmlFor={id} className="lg:sr-only">
        {rotulo}
      </Label>
      {children}
      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}
