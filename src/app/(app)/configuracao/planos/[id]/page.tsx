import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioPlano } from "@/components/configuracao/plano";
import { Skeleton } from "@/components/ui/skeleton";
import {
  lerPlano,
  listarAdicionais,
  listarPlanos,
  listarRegionais,
  listarServicos,
} from "@/lib/configuracao/leitura";
import { type DadosDoPlano, NOVO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Plano" };

export default function Pagina({ params }: PageProps<"/configuracao/planos/[id]">) {
  return (
    <>
      <Cabecalho titulo="Plano" voltar={{ href: "/configuracao/planos", nome: "Planos" }} />
      <Suspense fallback={<Skeleton className="mt-6 h-96 max-w-4xl rounded-xl" />}>
        {params.then(({ id }) => (
          <Formulario id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function Formulario({ id }: { id: string }) {
  await exigirAdmin();
  const nova = id === NOVO;
  const [plano, planos, regionais, servicos, adicionais] = await Promise.all([
    nova ? null : lerPlano(id),
    listarPlanos(),
    listarRegionais(),
    listarServicos(),
    listarAdicionais(),
  ]);
  if (!plano && !nova) notFound();

  const vazio: DadosDoPlano = {
    nome: "",
    descricao: "",
    tipo_veiculo: "carro",
    // No fim da fila, com folga para encaixar outro no meio.
    ordem: Math.max(0, ...planos.map((p) => p.ordem)) + 10,
    regionais: [],
  };
  return (
    <FormularioPlano
      id={nova ? null : id}
      inicial={plano ?? vazio}
      regionais={regionais}
      servicos={servicos.map(({ id, nome }) => ({ id, nome }))}
      adicionais={adicionais.map(({ id, nome, preco_centavos }) => ({ id, nome, preco_centavos }))}
      faixas={planos.find((p) => p.id === id)?.faixas ?? 0}
    />
  );
}
