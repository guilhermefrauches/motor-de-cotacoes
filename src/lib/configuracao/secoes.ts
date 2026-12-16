import {
  Building2,
  LifeBuoy,
  type LucideIcon,
  MapPinned,
  Table2,
} from "lucide-react";

/** Só entra aqui o que já funciona. */
export const SECOES: { href: string; nome: string; descricao: string; Icone: LucideIcon }[] = [
  {
    href: "/configuracao/regionais",
    nome: "Regionais",
    descricao: "Os estados de cada regional",
    Icone: MapPinned,
  },
  {
    href: "/configuracao/bases",
    nome: "Bases",
    descricao: "As equipes de venda e as regionais que atendem",
    Icone: Building2,
  },
  {
    href: "/configuracao/servicos",
    nome: "Serviços",
    descricao: "O que os planos podem incluir",
    Icone: LifeBuoy,
  },
  {
    href: "/configuracao/tabelas",
    nome: "Tabelas de preço",
    descricao: "Vigência, mensalidades, adesão e participação",
    Icone: Table2,
  },
];
