"use client";

import {
  ChartNoAxesColumn,
  Ellipsis,
  FilePlus2,
  FileText,
  Handshake,
  House,
  type LucideIcon,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface Item {
  href: string;
  nome: string;
  /** Para a barra do celular, onde cabem quatro. */
  curto?: string;
  Icone: LucideIcon;
  soAdmin?: boolean;
  /** Vai para "Mais" quando não cabe na barra. */
  secundario?: boolean;
}

/** Só entra aqui o que já funciona. */
const ITENS: Item[] = [
  { href: "/", nome: "Início", Icone: House },
  { href: "/negociacoes/nova", nome: "Nova negociação", curto: "Nova", Icone: FilePlus2 },
  { href: "/funil", nome: "Funil", Icone: ChartNoAxesColumn },
  { href: "/negociacoes", nome: "Negociações", Icone: Handshake, secundario: true },
  { href: "/cotacoes", nome: "Cotações", Icone: FileText, secundario: true },
  {
    href: "/configuracao",
    nome: "Configuração",
    Icone: Settings,
    soAdmin: true,
    secundario: true,
  },
];
const CABEM_NA_BARRA = 4;

const ESTILO =
  "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base md:text-white/75 md:hover:bg-white/10 md:hover:text-white";
const ATUAL = "font-semibold text-noite md:bg-white/10 md:text-white";

/**
 * Barra inferior no celular, coluna no computador. Esconder um item é só conveniência: quem
 * decide o acesso é cada página.
 */
export function Menu({ admin }: { admin: boolean }) {
  const caminho = usePathname();
  const [mais, setMais] = useState(false);
  const itens = ITENS.filter((i) => admin || !i.soAdmin);
  const sobram = itens.length > CABEM_NA_BARRA;
  // O endereço mais específico vence: em /negociacoes/nova, só "Nova negociação" acende.
  const aberto = itens
    .filter(({ href }) => caminho === href || caminho.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:static md:flex-col md:gap-1 md:border-0 md:bg-transparent md:p-0"
    >
      {itens.map(({ href, nome, curto, Icone, secundario }) => (
        <Link
          key={href}
          href={href}
          aria-label={nome}
          aria-current={href === aberto?.href ? "page" : undefined}
          className={cn(
            ESTILO,
            href === aberto?.href && ATUAL,
            sobram && secundario && "max-md:hidden",
          )}
        >
          <Icone aria-hidden="true" className="size-5" />
          <span className={curto && "max-md:hidden"}>{nome}</span>
          {curto && <span className="md:hidden">{curto}</span>}
        </Link>
      ))}
      {sobram && (
        <Popover open={mais} onOpenChange={setMais}>
          <PopoverTrigger
            className={cn(ESTILO, aberto?.secundario && ATUAL, "cursor-pointer md:hidden")}
          >
            <Ellipsis aria-hidden="true" className="size-5" />
            Mais
          </PopoverTrigger>
          <PopoverContent align="end" className="w-60 gap-1 md:hidden">
            {itens
              .filter((i) => i.secundario)
              .map(({ href, nome, Icone }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMais(false)}
                  aria-current={href === aberto?.href ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-lg px-3 text-base outline-none hover:bg-muted focus-visible:bg-muted",
                    href === aberto?.href && "font-semibold text-noite",
                  )}
                >
                  <Icone aria-hidden="true" className="size-5" />
                  {nome}
                </Link>
              ))}
          </PopoverContent>
        </Popover>
      )}
    </nav>
  );
}
