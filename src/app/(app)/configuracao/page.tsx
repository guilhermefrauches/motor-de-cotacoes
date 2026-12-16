import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { SECOES } from "@/lib/configuracao/secoes";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Configuração" };

export default function Pagina() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Configuração</h1>
      <p className="mt-1 text-muted-foreground">
        O que você salvar aqui vale na próxima cotação. As cotações já geradas não mudam.
      </p>
      <Suspense fallback={<Skeleton className="mt-6 h-96 rounded-xl" />}>
        <Secoes />
      </Suspense>
    </>
  );
}

async function Secoes() {
  await exigirAdmin();
  return (
    <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {SECOES.map(({ href, nome, descricao, Icone }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex h-full items-center gap-4 rounded-xl border bg-card p-4 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Icone aria-hidden="true" className="size-6 shrink-0 text-noite" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{nome}</p>
              <p className="text-sm text-muted-foreground">{descricao}</p>
            </div>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
