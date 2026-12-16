import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioServico } from "@/components/configuracao/servico";
import { Skeleton } from "@/components/ui/skeleton";
import { listarServicos } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Serviço" };

export default function Pagina({ params }: PageProps<"/configuracao/servicos/[id]">) {
  return (
    <>
      <Cabecalho titulo="Serviço" voltar={{ href: "/configuracao/servicos", nome: "Serviços" }} />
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
  const servico = (await listarServicos()).find((s) => s.id === id) ?? null;
  if (!servico && id !== NOVO) notFound();
  return <FormularioServico servico={servico} />;
}
