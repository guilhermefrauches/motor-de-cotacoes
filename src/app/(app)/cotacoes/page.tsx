import type { Metadata } from "next";
import { Suspense } from "react";
import { ListaDeCotacoes } from "@/components/cotacao/lista";
import { Skeleton } from "@/components/ui/skeleton";
import { listarCotacoes } from "@/lib/cotacoes";
import { hojeEmSaoPaulo } from "@/lib/formato";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Cotações" };

export default function Pagina() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Cotações</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-64 rounded-xl" />}>
        <Lista />
      </Suspense>
    </>
  );
}

async function Lista() {
  await exigirUsuario();
  const { cotacoes, total } = await listarCotacoes();
  if (cotacoes.length === 0) {
    return (
      <div className="mt-6 rounded-xl border bg-card p-6">
        <p className="font-semibold">Nenhuma cotação foi gerada ainda.</p>
        <p className="mt-1 text-muted-foreground">
          Abra uma negociação, escolha o plano e gere a cotação. Ela aparece aqui.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-6">
      <ListaDeCotacoes cotacoes={cotacoes} hoje={hojeEmSaoPaulo()} comCliente />
      {total > cotacoes.length && (
        <p className="mt-3 text-sm text-muted-foreground">
          Mostrando as {cotacoes.length} mais recentes de {total}.
        </p>
      )}
    </div>
  );
}
