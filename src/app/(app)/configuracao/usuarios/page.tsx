import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarBases } from "@/lib/configuracao/leitura";
import { PAPEIS } from "@/lib/configuracao/regras";
import { listarUsuarios } from "@/lib/configuracao/usuarios";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Usuários" };
const HREF = "/configuracao/usuarios";

export default function Pagina({ searchParams }: PageProps<"/configuracao/usuarios">) {
  return (
    <PaginaDaLista
      titulo="Usuários"
      href={HREF}
      novo="Novo usuário"
      salvo="Salvo."
      busca={searchParams}
    >
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  const eu = await exigirAdmin();
  const [usuarios, bases] = await Promise.all([listarUsuarios(), listarBases()]);
  return (
    <Itens
      href={HREF}
      vazio="Nenhum usuário ainda."
      itens={usuarios.map((u) => ({
        id: u.id,
        nome: u.id === eu.id ? `${u.nome} (você)` : u.nome,
        detalhe: [PAPEIS[u.papel], bases.find((b) => b.id === u.base_id)?.nome, u.email]
          .filter(Boolean)
          .join(", "),
        aviso: u.ativo ? undefined : "Acesso desativado",
      }))}
    />
  );
}
