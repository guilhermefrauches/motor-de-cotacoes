import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/marca/logo";
import { TorreIluminando } from "@/components/marca/simbolo";
import { lerUsuario } from "@/lib/sessao";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar" };

export default function Pagina() {
  return (
    <main className="relative grid flex-1 grid-rows-[auto_1fr] overflow-hidden lg:grid-cols-2 lg:grid-rows-1">
      <Suspense>
        <PularSeJaEntrou />
      </Suspense>
      <div className="relative bg-noite px-6 pt-10 pb-16 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo className="text-white lg:text-3xl" />
        <p className="mt-8 max-w-[14ch] font-heading text-3xl leading-tight font-semibold lg:mt-0 lg:max-w-[9ch] lg:text-5xl">
          Da placa à proposta, sem perder o cliente.
        </p>
        {/* A luz da torre cai sobre o formulário. */}
        <TorreIluminando className="absolute right-8 bottom-0 hidden h-[58%] text-white xl:block" />
      </div>
      <div className="-mt-8 px-4 pb-10 lg:mt-0 lg:flex lg:items-center lg:justify-center lg:p-12">
        <div className="relative mx-auto w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm lg:p-8">
          <h1 className="text-2xl font-semibold text-noite">Entrar</h1>
          <p className="mt-1 text-muted-foreground">Use o acesso que o administrador criou.</p>
          <FormularioEntrar />
        </div>
      </div>
    </main>
  );
}

/** Quem já está com a sessão aberta não precisa ver o login. */
async function PularSeJaEntrou() {
  const usuario = await lerUsuario();
  if (usuario?.ativo) redirect("/negociacoes");
  return null;
}
