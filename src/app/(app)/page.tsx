import { ChartNoAxesColumn, ChevronRight, FilePlus2, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarDiaPorExtenso } from "@/lib/formato";
import { lerResumoDoDia } from "@/lib/inicio";
import { ETAPAS } from "@/lib/rotulos";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Início" };

export default function Pagina() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Início</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-96 rounded-xl" />}>
        <Resumo />
      </Suspense>
    </>
  );
}

async function Resumo() {
  const usuario = await exigirUsuario();
  const { abertas, vendas, cotacoesHoje, enviadasHoje } = await lerResumoDoDia();
  const total = abertas.reduce((soma, { quantas }) => soma + quantas, 0);

  return (
    <>
      <p className="mt-1 text-muted-foreground">
        {formatarDiaPorExtenso(new Date())}.{" "}
        {usuario.papel === "admin" ? "Números de toda a equipe." : "Seus números."}
      </p>

      <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap">
        <Button asChild size="lg">
          <Link href="/negociacoes/nova">
            <FilePlus2 aria-hidden="true" />
            Nova negociação
          </Link>
        </Button>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Button asChild size="lg" variant="outline">
            <Link href="/funil">
              <ChartNoAxesColumn aria-hidden="true" />
              Ver funil
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/cotacoes">
              <FileText aria-hidden="true" />
              Ver cotações
            </Link>
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="abertas" className="rounded-xl border bg-card">
          <div className="flex items-baseline justify-between gap-4 p-5 pb-3">
            <h2 id="abertas" className="text-lg font-semibold text-noite">
              Negociações abertas
            </h2>
            <p className="text-3xl font-semibold text-noite">{total}</p>
          </div>
          <ul className="divide-y border-t">
            {abertas.map(({ etapa, quantas }) => (
              <Linha key={etapa} href={`/funil?etapa=${etapa}`} nome={ETAPAS[etapa]} valor={quantas} />
            ))}
          </ul>
          {total === 0 && (
            <p className="border-t p-5 text-muted-foreground">
              Cadastre um cliente e o veículo para começar.
            </p>
          )}
        </section>

        <section aria-labelledby="resultado" className="rounded-xl border bg-card">
          <h2 id="resultado" className="p-5 pb-3 text-lg font-semibold text-noite">
            Resultado
          </h2>
          <ul className="divide-y border-t">
            <Linha href="/cotacoes" nome="Cotações geradas hoje" valor={cotacoesHoje} />
            <Linha href="/cotacoes" nome="Propostas enviadas hoje" valor={enviadasHoje} />
            <Linha href="/funil?etapa=venda" nome="Vendas no total" valor={vendas} />
          </ul>
        </section>
      </div>
    </>
  );
}

function Linha({ href, nome, valor }: { href: string; nome: string; valor: number }) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-14 items-center gap-3 px-5 py-2 outline-none hover:bg-muted/50 focus-visible:bg-muted"
      >
        <span className="min-w-0 flex-1">{nome}</span>
        <span className="text-xl font-semibold text-noite">{valor}</span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
