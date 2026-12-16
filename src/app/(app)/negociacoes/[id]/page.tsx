import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EtiquetaDaEtapa } from "@/components/negociacao/etapa";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarAno, formatarCelular, formatarDinheiro, formatarPlaca } from "@/lib/formato";
import { lerNegociacao } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Negociação" };

export default function Pagina({ params }: PageProps<"/negociacoes/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      {params.then(({ id }) => (
        <Conteudo id={id} />
      ))}
    </Suspense>
  );
}

async function Conteudo({ id }: { id: string }) {
  await exigirUsuario();
  const n = await lerNegociacao(id);
  if (!n) notFound();

  const veiculo = [
    n.ano_modelo && formatarAno(n.ano_modelo),
    n.placa && formatarPlaca(n.placa),
    n.uf && `circula em ${n.uf}`,
    `FIPE ${formatarDinheiro(n.valor_fipe_centavos)}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold text-noite">{n.cliente_nome}</h1>
          <EtiquetaDaEtapa etapa={n.etapa} />
        </div>
        <p className="mt-1 text-muted-foreground">
          {formatarCelular(n.cliente_celular)}
          {n.cliente_email && `, ${n.cliente_email}`}
        </p>
        <p className="mt-3 font-semibold">
          {n.marca} {n.modelo}
        </p>
        <p className="text-muted-foreground">{veiculo.join(", ")}</p>
      </div>
      <Button asChild variant="outline">
        <Link href={`/negociacoes/${n.id}/editar`}>
          <Pencil aria-hidden="true" />
          Corrigir dados
        </Link>
      </Button>
    </div>
  );
}
