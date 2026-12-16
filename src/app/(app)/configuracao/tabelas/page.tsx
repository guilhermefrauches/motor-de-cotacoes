import type { Metadata } from "next";
import { Itens, PaginaDaLista } from "@/components/configuracao/lista";
import { listarRegionais, listarTabelas } from "@/lib/configuracao/leitura";
import { type Situacao, situacaoDaTabela } from "@/lib/configuracao/tabela";
import { formatarData, hojeEmSaoPaulo } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Tabelas de preço" };
const HREF = "/configuracao/tabelas";

const SITUACOES: Record<Situacao, string> = {
  valendo: "Valendo hoje",
  futura: "Ainda não começou",
  encerrada: "Encerrada",
  substituida: "Substituída por uma mais recente",
};

export default function Pagina({ searchParams }: PageProps<"/configuracao/tabelas">) {
  return (
    <PaginaDaLista titulo="Tabelas de preço" href={HREF} novo="Nova tabela" busca={searchParams}>
      <Lista />
    </PaginaDaLista>
  );
}

async function Lista() {
  await exigirAdmin();
  const [tabelas, regionais] = await Promise.all([listarTabelas(), listarRegionais()]);
  const hoje = hojeEmSaoPaulo();
  const comSituacao = tabelas.map((t) => ({ ...t, situacao: situacaoDaTabela(t, tabelas, hoje) }));
  const semTabela = regionais.filter(
    (r) => !comSituacao.some((t) => t.regional_id === r.id && t.situacao === "valendo"),
  );
  return (
    <>
      {semTabela.length > 0 && (
        <p className="mt-6 rounded-xl border border-destructive bg-card p-4 text-destructive">
          Sem tabela valendo hoje: {semTabela.map((r) => r.nome).join(", ")}. Não dá para cotar
          veículos desses estados.
        </p>
      )}
      <Itens
        href={HREF}
        vazio="Nenhuma tabela de preços ainda. Sem tabela não dá para cotar."
        itens={comSituacao.map((t) => ({
          id: t.id,
          nome: t.nome,
          detalhe: `${t.regional.nome}, ${
            t.vigente_ate
              ? `de ${formatarData(t.vigente_de)} a ${formatarData(t.vigente_ate)}`
              : `desde ${formatarData(t.vigente_de)}`
          }. ${SITUACOES[t.situacao]}.`,
        }))}
      />
    </>
  );
}
