import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarServicos } from "@/lib/configuracao/leitura";
import { TIPOS_DE_SERVICO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Serviços" };
const HREF = "/configuracao/servicos";

export default function Pagina({ searchParams }: PageProps<"/configuracao/servicos">) {
  return (
    <PaginaDaLista titulo="Serviços" href={HREF} novo="Novo serviço" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const servicos = await listarServicos();
  return (
    <Itens
      href={HREF}
      vazio="Nenhum serviço ainda."
      itens={servicos.map((s) => ({
        id: s.id,
        nome: s.nome,
        detalhe: `${TIPOS_DE_SERVICO[s.tipo]}: ${s.planos.length > 0 ? s.planos.join(", ") : "em nenhum plano"}`,
      }))}
    />
  );
}
