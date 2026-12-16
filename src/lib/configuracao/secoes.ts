import {
  Building2,
  CirclePlus,
  LifeBuoy,
  type LucideIcon,
  MapPinned,
  ShieldCheck,
  Table2,
  UsersRound,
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
    href: "/configuracao/adicionais",
    nome: "Adicionais",
    descricao: "Preço e o que não pode ir junto",
    Icone: CirclePlus,
  },
  {
    href: "/configuracao/planos",
    nome: "Planos",
    descricao: "Serviços e adicionais em cada regional",
    Icone: ShieldCheck,
  },
  {
    href: "/configuracao/tabelas",
    nome: "Tabelas de preço",
    descricao: "Vigência, mensalidades, adesão e participação",
    Icone: Table2,
  },
  {
    href: "/configuracao/usuarios",
    nome: "Usuários",
    descricao: "Quem entra, com que perfil e em que base",
    Icone: UsersRound,
  },
];
