import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarRegionais } from "@/lib/configuracao/leitura";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Regionais" };
const HREF = "/configuracao/regionais";

export default function Pagina({ searchParams }: PageProps<"/configuracao/regionais">) {
  return (
    <PaginaDaLista titulo="Regionais" href={HREF} novo="Nova regional" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const regionais = await listarRegionais();
  return (
    <Itens
      href={HREF}
      vazio="Nenhuma regional ainda. Sem regional não dá para cotar."
      itens={regionais.map((r) => ({
        id: r.id,
        nome: r.nome,
        detalhe: r.ufs.join(", "),
        aviso: r.ufs.length === 0 ? "Nenhum estado" : undefined,
      }))}
    />
  );
}
