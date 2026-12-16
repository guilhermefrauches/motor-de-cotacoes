import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarPlanos, listarRegionais } from "@/lib/configuracao/leitura";
import { TIPOS } from "@/lib/rotulos";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Planos" };
const HREF = "/configuracao/planos";

export default function Pagina({ searchParams }: PageProps<"/configuracao/planos">) {
  return (
    <PaginaDaLista titulo="Planos" href={HREF} novo="Novo plano" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const [planos, regionais] = await Promise.all([listarPlanos(), listarRegionais()]);
  return (
    <Itens
      href={HREF}
      vazio="Nenhum plano ainda. Sem plano não dá para cotar."
      itens={planos.map((p) => {
        const atendidas = regionais.filter((r) => p.regionais.includes(r.id)).map((r) => r.nome);
        const onde =
          atendidas.length === regionais.length ? "todas as regionais" : atendidas.join(", ");
        return {
          id: p.id,
          nome: p.nome,
          detalhe: `${TIPOS[p.tipo_veiculo]}: ${onde || "nenhuma regional"}`,
          aviso:
            p.faixas === 0
              ? "Sem preço nas tabelas: não aparece na cotação"
              : atendidas.length === 0
                ? "Não aparece na cotação"
                : undefined,
        };
      })}
    />
  );
}
