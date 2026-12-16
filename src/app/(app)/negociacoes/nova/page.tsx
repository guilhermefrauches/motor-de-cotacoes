import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioNegociacao } from "@/components/negociacao/formulario";
import { Skeleton } from "@/components/ui/skeleton";
import { hojeEmSaoPaulo } from "@/lib/formato";
import { lerOpcoesDoFormulario } from "@/lib/negociacoes";
import { exigirUsuario } from "@/lib/sessao";

export const metadata: Metadata = { title: "Nova negociação" };

export default function Pagina() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-noite">Nova negociação</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-96 max-w-3xl rounded-xl" />}>
        <Formulario />
      </Suspense>
    </>
  );
}

async function Formulario() {
  const usuario = await exigirUsuario();
  const opcoes = await lerOpcoesDoFormulario();
  return (
    <FormularioNegociacao
      opcoes={opcoes}
      anoAtual={Number(hojeEmSaoPaulo().slice(0, 4))}
      baseId={usuario.baseId ?? ""}
      escolheBase={usuario.papel === "admin"}
    />
  );
}
