import { ChevronRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EtiquetaDaEtapa } from "@/components/negociacao/etapa";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDinheiro } from "@/lib/formato";
import { listarNegociacoes, type NegociacaoNaLista } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Negociações" };

export default function Pagina() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-noite">Negociações</h1>
        <BotaoNova />
      </div>
      <Suspense fallback={<Skeleton className="mt-6 h-64 rounded-xl" />}>
        <Lista />
      </Suspense>
    </>
  );
}

function BotaoNova() {
  return (
    // No celular, o menu inferior já tem esse botão ao alcance do polegar.
    <Button asChild className="max-md:hidden">
      <Link href="/negociacoes/nova">
        <Plus aria-hidden="true" />
        Nova negociação
      </Link>
    </Button>
  );
}

async function Lista() {
  const usuario = await exigirUsuario();
  const { negociacoes, total } = await listarNegociacoes();

  if (negociacoes.length === 0) {
    return (
      <div className="mt-6 rounded-xl border bg-card p-6">
        <p className="font-semibold">
          {usuario.papel === "admin"
            ? "Nenhuma negociação foi criada ainda."
            : "Você ainda não tem negociações."}
        </p>
        <p className="mt-1 text-muted-foreground">
          Cadastre o cliente e o veículo para ver os planos e os preços.
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-6 divide-y overflow-hidden rounded-xl border bg-card">
        {negociacoes.map((n) => (
          <li key={n.id}>
            <Link
              href={`/negociacoes/${n.id}`}
              className="flex items-center gap-3 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted"
            >
              <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 md:grid-cols-[1fr_12rem_9rem] md:items-center">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{n.cliente_nome}</p>
                  <p className="truncate text-muted-foreground">
                    {n.marca} {n.modelo}
                  </p>
                  {usuario.papel === "admin" && n.vendedor && (
                    <p className="truncate text-sm text-muted-foreground">
                      Vendedor: {n.vendedor.nome}
                    </p>
                  )}
                </div>
                <UltimaCotacao cotacao={n.cotacoes[0]} />
                <div className="md:text-right">
                  <EtiquetaDaEtapa etapa={n.etapa} />
                </div>
              </div>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      {total > negociacoes.length && (
        <p className="mt-3 text-sm text-muted-foreground">
          Mostrando as {negociacoes.length} mais recentes de {total}.
        </p>
      )}
    </>
  );
}

function UltimaCotacao({ cotacao }: { cotacao?: NegociacaoNaLista["cotacoes"][number] }) {
  if (!cotacao) return <p className="text-muted-foreground">Sem cotação</p>;
  return (
    <p>
      {cotacao.mensalidade_final_centavos === null ? (
        "Fora da tabela"
      ) : (
        <>
          <span className="font-semibold">
            {formatarDinheiro(cotacao.mensalidade_final_centavos)}
          </span>{" "}
          por mês
        </>
      )}
      <span className="text-sm text-muted-foreground md:block"> Cotação nº {cotacao.numero}</span>
    </p>
  );
}
