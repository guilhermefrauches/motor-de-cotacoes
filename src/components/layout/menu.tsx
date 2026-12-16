"use client";

import { FilePlus2, FileText, Handshake, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Só entra aqui o que já funciona. */
const ITENS: { href: string; nome: string; Icone: LucideIcon }[] = [
  { href: "/negociacoes/nova", nome: "Nova negociação", Icone: FilePlus2 },
  { href: "/negociacoes", nome: "Negociações", Icone: Handshake },
  { href: "/cotacoes", nome: "Cotações", Icone: FileText },
];

/** Barra inferior no celular, coluna no computador. */
export function Menu() {
  const caminho = usePathname();
  // O endereço mais específico vence: em /negociacoes/nova, só "Nova negociação" acende.
  const aberto = ITENS.filter(({ href }) => caminho === href || caminho.startsWith(`${href}/`)).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:gap-1 md:border-0 md:bg-transparent md:p-0"
    >
      {ITENS.map(({ href, nome, Icone }) => {
        const atual = href === aberto?.href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={atual ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base md:text-white/75 md:hover:bg-white/10 md:hover:text-white",
              atual && "font-semibold text-noite md:bg-white/10 md:text-white",
            )}
          >
            <Icone aria-hidden="true" className="size-5" />
            {nome}
          </Link>
        );
      })}
    </nav>
  );
}
