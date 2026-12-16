import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioBase } from "@/components/configuracao/base";
import { Skeleton } from "@/components/ui/skeleton";
import { listarBases, listarRegionais, usoDaBase } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Base" };

export default function Pagina({ params }: PageProps<"/configuracao/bases/[id]">) {
  return (
    <>
      <Cabecalho titulo="Base" voltar={{ href: "/configuracao/bases", nome: "Bases" }} />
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
  const [bases, regionais, uso] = await Promise.all([
    listarBases(),
    listarRegionais(),
    usoDaBase(id),
  ]);
  const base = bases.find((b) => b.id === id) ?? null;
  if (!base && id !== NOVO) notFound();
  return <FormularioBase base={base} regionais={regionais} uso={uso} />;
}
