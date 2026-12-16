import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarBases, listarRegionais } from "@/lib/configuracao/leitura";
import { PUBLICOS } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Bases" };
const HREF = "/configuracao/bases";

export default function Pagina({ searchParams }: PageProps<"/configuracao/bases">) {
  return (
    <PaginaDaLista titulo="Bases" href={HREF} novo="Nova base" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const [bases, regionais] = await Promise.all([listarBases(), listarRegionais()]);
  return (
    <Itens
      href={HREF}
      vazio="Nenhuma base ainda. Todo vendedor precisa de uma."
      itens={bases.map((b) => ({
        id: b.id,
        nome: b.nome,
        detalhe: [
          PUBLICOS[b.publico],
          b.regionais.length === regionais.length
            ? "todas as regionais"
            : regionais
                .filter((r) => b.regionais.includes(r.id))
                .map((r) => r.nome)
                .join(", "),
        ].join(": "),
      }))}
    />
  );
}
