import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormularioAdicional } from "@/components/configuracao/adicional";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { Skeleton } from "@/components/ui/skeleton";
import { listarAdicionais } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Adicional" };

export default function Pagina({ params }: PageProps<"/configuracao/adicionais/[id]">) {
  return (
    <>
      <Cabecalho
        titulo="Adicional"
        voltar={{ href: "/configuracao/adicionais", nome: "Adicionais" }}
      />
      <Suspense fallback={<Skeleton className="mt-6 h-96 max-w-3xl rounded-xl" />}>
        {params.then(({ id }) => (
          <Formulario id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function Formulario({ id }: { id: string }) {
  await exigirAdmin();
  const adicionais = await listarAdicionais();
  const adicional = adicionais.find((a) => a.id === id) ?? null;
  if (!adicional && id !== NOVO) notFound();
  return (
    <FormularioAdicional adicional={adicional} outros={adicionais.filter((a) => a.id !== id)} />
  );
}
