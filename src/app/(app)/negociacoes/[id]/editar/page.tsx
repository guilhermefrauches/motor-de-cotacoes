import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioNegociacao } from "@/components/negociacao/formulario";
import { Skeleton } from "@/components/ui/skeleton";
import { hojeEmSaoPaulo } from "@/lib/formato";
import { lerNegociacao, lerOpcoesDoFormulario } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Corrigir dados" };

export default function Pagina({ params }: PageProps<"/negociacoes/[id]/editar">) {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Corrigir cliente e veículo</h1>
      <p className="mt-1 text-muted-foreground">As cotações já geradas continuam como estão.</p>
      <Suspense fallback={<Skeleton className="mt-6 h-96 max-w-3xl rounded-xl" />}>
        {params.then(({ id }) => (
          <Formulario id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function Formulario({ id }: { id: string }) {
  await exigirUsuario();
  const [negociacao, opcoes] = await Promise.all([lerNegociacao(id), lerOpcoesDoFormulario()]);
  if (!negociacao) notFound();
  return (
    <FormularioNegociacao
      negociacao={negociacao}
      opcoes={opcoes}
      anoAtual={Number(hojeEmSaoPaulo().slice(0, 4))}
      baseId={negociacao.base_id}
      escolheBase={false}
    />
  );
}
