import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Filtros } from "@/components/funil/filtros";
import { Quadro } from "@/components/funil/quadro";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { lerEtapa, lerFiltros } from "@/lib/funil";
import { listarFunil, listarVendedores } from "@/lib/negociacoes-do-funil";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Funil" };

export default function Pagina({ searchParams }: PageProps<"/funil">) {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Funil</h1>
      <Suspense fallback={<Skeleton className="mt-4 h-96 rounded-xl" />}>
        {searchParams.then((busca) => (
          <Conteudo busca={busca} />
        ))}
      </Suspense>
    </>
  );
}

async function Conteudo({
  busca,
}: {
  busca: Awaited<PageProps<"/funil">["searchParams"]>;
}) {
  const usuario = await exigirUsuario();
  const admin = usuario.papel === "admin";
  const filtros = lerFiltros(busca);
  if (!admin) filtros.vendedor = "";
  const [{ negociacoes, cortado }, vendedores] = await Promise.all([
    listarFunil(filtros),
    admin ? listarVendedores() : undefined,
  ]);
  const etapaInicial = lerEtapa(busca.etapa);
  const filtrando = !!(filtros.busca || filtros.periodo || filtros.vendedor);

  return (
    <>
      <Filtros filtros={filtros} vendedores={vendedores} />
      {negociacoes.length === 0 ? (
        <div className="mt-6 rounded-xl border bg-card p-6">
          <p className="font-semibold">
            {filtrando ? "Nada encontrado com esses filtros." : "O funil ainda está vazio."}
          </p>
          <p className="mt-1 text-muted-foreground">
            {filtrando
              ? "Tente outro nome, placa ou período."
              : "Toda negociação nova começa na etapa Novo lead."}
          </p>
          {!filtrando && (
            <Button asChild className="mt-5">
              <Link href="/negociacoes/nova">Nova negociação</Link>
            </Button>
          )}
        </div>
      ) : (
        <Quadro
          key={etapaInicial}
          negociacoes={negociacoes}
          comVendedor={admin}
          etapaInicial={etapaInicial}
        />
      )}
      {cortado && (
        <p className="mt-3 text-sm text-muted-foreground">
          Há mais negociações antigas do que cabe aqui. Use o período ou o vendedor para ver o resto.
        </p>
      )}
    </>
  );
}
