import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioRegional } from "@/components/configuracao/regional";
import { Skeleton } from "@/components/ui/skeleton";
import { listarRegionais, usoDaRegional } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Regional" };

export default function Pagina({ params }: PageProps<"/configuracao/regionais/[id]">) {
  return (
    <>
      <Cabecalho titulo="Regional" voltar={{ href: "/configuracao/regionais", nome: "Regionais" }} />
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
  const [regionais, uso] = await Promise.all([listarRegionais(), usoDaRegional(id)]);
  const regional = regionais.find((r) => r.id === id) ?? null;
  if (!regional && id !== NOVO) notFound();
  return (
    <FormularioRegional
      regional={regional}
      outras={regionais.filter((r) => r.id !== id)}
      uso={uso}
    />
  );
}
