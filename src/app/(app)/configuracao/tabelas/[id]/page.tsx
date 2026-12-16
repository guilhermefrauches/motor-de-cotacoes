import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioTabela } from "@/components/configuracao/tabela";
import { Skeleton } from "@/components/ui/skeleton";
import { lerOpcoesDaTabela, lerTabela, listarTabelas } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { type DadosDaTabela, diaSeguinte, situacaoDaTabela } from "@/lib/configuracao/tabela";
import { formatarData, hojeEmSaoPaulo } from "@/lib/formato";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Tabela de preços" };

export default function Pagina({
  params,
  searchParams,
}: PageProps<"/configuracao/tabelas/[id]">) {
  return (
    <>
      <Cabecalho
        titulo="Tabela de preços"
        voltar={{ href: "/configuracao/tabelas", nome: "Tabelas de preço" }}
      />
      <Suspense fallback={<Skeleton className="mt-6 h-96 rounded-xl" />}>
        {Promise.all([params, searchParams]).then(([{ id }, { copiar }]) => (
          <Formulario id={id} copiar={typeof copiar === "string" ? copiar : undefined} />
        ))}
      </Suspense>
    </>
  );
}

const EM_BRANCO: DadosDaTabela = {
  versao: 1,
  regional_id: "",
  lista_id: "",
  nome: "",
  vigente_de: "",
  vigente_ate: "",
  adesao_padrao_centavos: null,
  faixas: [],
};

async function Formulario({ id, copiar }: { id: string; copiar?: string }) {
  await exigirAdmin();
  const nova = id === NOVO;
  const origem = nova ? copiar : id;
  const [lida, opcoes, tabelas] = await Promise.all([
    origem ? lerTabela(origem) : null,
    lerOpcoesDaTabela(),
    listarTabelas(),
  ]);
  if (origem && !lida) notFound();

  const hoje = hojeEmSaoPaulo();
  const atual = tabelas.find((t) => t.id === id);
  // A lista só tem código: para quem escolhe, ela é a da tabela que a usa.
  const listas = new Map<string, string[]>();
  for (const t of tabelas) listas.set(t.lista_id, [...(listas.get(t.lista_id) ?? []), t.nome]);

  return (
    <FormularioTabela
      id={nova ? null : id}
      inicial={nova ? novaTabela(lida, tabelas, hoje) : (lida ?? EM_BRANCO)}
      opcoes={opcoes}
      listas={[...listas].map(([lista, nomes]) => ({ id: lista, nome: `A de ${nomes.join(", ")}` }))}
      situacao={atual ? situacaoDaTabela(atual, tabelas, hoje) : null}
    />
  );
}

/** Começa amanhã, ou depois da última da regional, que não pode ter duas no mesmo dia. */
function novaTabela(
  origem: DadosDaTabela | null,
  tabelas: { regional_id: string; vigente_de: string }[],
  hoje: string,
): DadosDaTabela {
  if (!origem) return { ...EM_BRANCO, vigente_de: diaSeguinte(hoje) };
  const ultima = tabelas
    .filter((t) => t.regional_id === origem.regional_id)
    .reduce((maior, t) => (t.vigente_de > maior ? t.vigente_de : maior), hoje);
  const vigente_de = diaSeguinte(ultima);
  return {
    ...origem,
    versao: 1,
    nome: `${origem.nome.replace(/ \(a partir de .*\)$/, "")} (a partir de ${formatarData(vigente_de)})`,
    vigente_de,
    vigente_ate: "",
  };
}
