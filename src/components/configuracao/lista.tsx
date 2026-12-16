import { ChevronRight, CircleCheck, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NOVO } from "@/lib/configuracao/regras";
import { Cabecalho, VOLTAR_PARA_CONFIGURACAO } from "./cabecalho";

type Busca = Promise<Record<string, string | string[] | undefined>>;

export interface ItemDaLista {
  id: string;
  nome: string;
  detalhe: string;
  /** Algo que impede ou atrapalha cotar. */
  aviso?: string;
}

/** A página de cada cadastro: aviso do que foi feito, botão de criar e os itens. */
export function PaginaDaLista({
  titulo,
  href,
  novo,
  salvo = "Salvo. Já vale na próxima cotação.",
  busca,
  children,
}: {
  titulo: string;
  href: string;
  /** Texto do botão de criar. */
  novo: string;
  /** Aviso depois de salvar. */
  salvo?: string;
  busca: Busca;
  children: React.ReactNode;
}) {
  return (
    <>
      <Cabecalho titulo={titulo} voltar={VOLTAR_PARA_CONFIGURACAO}>
        <Button asChild>
          <Link href={`${href}/${NOVO}`}>
            <Plus aria-hidden="true" />
            {novo}
          </Link>
        </Button>
      </Cabecalho>
      <Suspense>
        {busca.then(({ feito }) => (
          <Feito feito={feito} salvo={salvo} />
        ))}
      </Suspense>
      <Suspense fallback={<Skeleton className="mt-6 h-64 rounded-xl" />}>{children}</Suspense>
    </>
  );
}

function Feito({ feito, salvo }: { feito?: string | string[]; salvo: string }) {
  if (feito !== "salvo" && feito !== "excluido") return null;
  return (
    <p role="status" className="mt-4 flex items-center gap-2 font-semibold text-sucesso">
      <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
      {feito === "salvo" ? salvo : "Excluído."}
    </p>
  );
}

export function Itens({ href, itens, vazio }: { href: string; itens: ItemDaLista[]; vazio: string }) {
  if (itens.length === 0) {
    return <p className="mt-6 rounded-xl border bg-card p-6 text-muted-foreground">{vazio}</p>;
  }
  return (
    <ul className="mt-6 divide-y overflow-hidden rounded-xl border bg-card">
      {itens.map((i) => (
        <li key={i.id}>
          <Link
            href={`${href}/${i.id}`}
            className="flex min-h-16 items-center gap-3 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted"
          >
            <div className="min-w-0 flex-1">
              <p className="break-words font-semibold">{i.nome}</p>
              {i.detalhe && <p className="break-words text-muted-foreground">{i.detalhe}</p>}
              {i.aviso && <p className="break-words text-destructive">{i.aviso}</p>}
            </div>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
