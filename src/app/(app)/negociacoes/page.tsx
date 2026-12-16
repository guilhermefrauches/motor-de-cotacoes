import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { exigirUsuario } from "@/lib/sessao";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Negociações" };

export default function Pagina() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Negociações</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-32 rounded-xl" />}>
        <Lista />
      </Suspense>
    </>
  );
}

async function Lista() {
  const usuario = await exigirUsuario();
  const supabase = await clienteDoUsuario();
  const { data, error } = await supabase
    .from("negociacoes")
    .select("id, cliente_nome, marca, modelo")
    .order("criada_em", { ascending: false })
    .limit(100);
  if (error) throw new Error(`Falha ao ler as negociações: ${error.message}`);

  if (data.length === 0) {
    return (
      <p className="mt-6 rounded-xl border bg-card p-6 text-muted-foreground">
        {usuario.papel === "admin"
          ? "Nenhuma negociação foi criada ainda."
          : "Você ainda não tem negociações."}
      </p>
    );
  }
  return (
    <ul className="mt-6 divide-y rounded-xl border bg-card">
      {data.map((n) => (
        <li key={n.id} className="p-4">
          <p className="font-semibold">{n.cliente_nome}</p>
          <p className="text-muted-foreground">
            {n.marca} {n.modelo}
          </p>
        </li>
      ))}
    </ul>
  );
}
