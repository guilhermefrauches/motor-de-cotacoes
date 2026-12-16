import { ChevronLeft } from "lucide-react";
import Link from "next/link";

/** Título da tela com o caminho de volta. */
export function Cabecalho({
  titulo,
  voltar,
  children,
}: {
  titulo: string;
  voltar: { href: string; nome: string };
  children?: React.ReactNode;
}) {
  return (
    <>
      <Link
        href={voltar.href}
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-md pr-2 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8"
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
        {voltar.nome}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold text-noite">{titulo}</h1>
        {children}
      </div>
    </>
  );
}

export const VOLTAR_PARA_CONFIGURACAO = { href: "/configuracao", nome: "Configuração" };
