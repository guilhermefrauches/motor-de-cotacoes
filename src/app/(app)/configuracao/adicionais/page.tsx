import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarAdicionais } from "@/lib/configuracao/leitura";
import { formatarDinheiro } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Adicionais" };
const HREF = "/configuracao/adicionais";

export default function Pagina({ searchParams }: PageProps<"/configuracao/adicionais">) {
  return (
    <PaginaDaLista titulo="Adicionais" href={HREF} novo="Novo adicional" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const adicionais = await listarAdicionais();
  const nomeDe = (id: string) => adicionais.find((a) => a.id === id)?.nome ?? id;
  return (
    <Itens
      href={HREF}
      vazio="Nenhum adicional ainda."
      itens={adicionais.map((a) => {
        const planos = [...new Set(a.ofertas.map((o) => o.plano))];
        const outroPreco = a.ofertas.some((o) => o.preco_centavos !== a.preco_centavos);
        const frases = [
          `${formatarDinheiro(a.preco_centavos)} por mês${outroPreco ? ", com outro preço em alguns planos" : ""}`,
          planos.length > 0 ? `Em ${planos.join(", ")}` : "Em nenhum plano",
          a.conflita_com.length > 0 && `Não vai junto com ${a.conflita_com.map(nomeDe).join(", ")}`,
        ];
        return { id: a.id, nome: a.nome, detalhe: frases.filter(Boolean).join(". ") };
      })}
    />
  );
}
