import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cotador } from "@/components/cotacao/cotador";
import { ListaDeCotacoes } from "@/components/cotacao/lista";
import { EtiquetaDaEtapa } from "@/components/negociacao/etapa";
import { MoverEtapa } from "@/components/negociacao/mover";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { carregarCatalogo, recortarCatalogo } from "@/lib/catalogo";
import {
  formatarAno,
  formatarCelular,
  formatarDinheiro,
  formatarPlaca,
  hojeEmSaoPaulo,
} from "@/lib/formato";
import { listarCotacoes } from "@/lib/cotacoes";
import { lerNegociacao, type Negociacao } from "@/lib/negociacoes";
import { MOTIVOS_DA_PERDA } from "@/lib/rotulos";
import { exigirUsuario } from "@/lib/sessao";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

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
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold text-noite">{n.cliente_nome}</h1>
            <EtiquetaDaEtapa etapa={n.etapa} />
          </div>
          {n.motivo_perda && (
            <p className="mt-1 text-destructive">
              {[MOTIVOS_DA_PERDA[n.motivo_perda], n.perda_detalhe].filter(Boolean).join(": ")}
            </p>
          )}
          <p className="mt-1 text-muted-foreground">
            {formatarCelular(n.cliente_celular)}
            {n.cliente_email && `, ${n.cliente_email}`}
          </p>
          <p className="mt-3 font-semibold">
            {n.marca} {n.modelo}
          </p>
          <p className="text-muted-foreground">{veiculo.join(", ")}</p>
        </div>
        <div className="flex gap-2">
          <MoverEtapa id={n.id} cliente={n.cliente_nome} etapa={n.etapa} />
          <Button asChild variant="outline">
            <Link href={`/negociacoes/${n.id}/editar`}>
              <Pencil aria-hidden="true" />
              Corrigir dados
            </Link>
          </Button>
        </div>
      </div>
      <div className="mt-8 max-md:pb-36">
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
          <Planos negociacao={n} />
        </Suspense>
        <Suspense>
          <CotacoesAnteriores negociacaoId={n.id} />
        </Suspense>
      </div>
    </>
  );
}

async function CotacoesAnteriores({ negociacaoId }: { negociacaoId: string }) {
  const { cotacoes } = await listarCotacoes(negociacaoId);
  if (cotacoes.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-xl font-semibold text-noite">Cotações geradas</h2>
      <ListaDeCotacoes cotacoes={cotacoes} hoje={hojeEmSaoPaulo()} />
    </section>
  );
}

async function Planos({ negociacao }: { negociacao: Negociacao }) {
  const data = hojeEmSaoPaulo();
  const catalogo = await carregarCatalogo(await clienteDoUsuario(), { marca: negociacao.marca });
  const { base_id: base, uf } = negociacao;
  return (
    <Cotador
      negociacao={negociacao}
      catalogo={recortarCatalogo(catalogo, { base, uf, data })}
      data={data}
    />
  );
}
