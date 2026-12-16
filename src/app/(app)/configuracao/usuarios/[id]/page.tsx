import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cabecalho } from "@/components/configuracao/cabecalho";
import { FormularioUsuario } from "@/components/configuracao/usuario";
import { Skeleton } from "@/components/ui/skeleton";
import { listarBases } from "@/lib/configuracao/leitura";
import { NOVO } from "@/lib/configuracao/regras";
import { lerUsuarioDaConfiguracao } from "@/lib/configuracao/usuarios";
import { exigirAdmin } from "@/lib/sessao";

export const metadata: Metadata = { title: "Usuário" };

export default function Pagina({ params }: PageProps<"/configuracao/usuarios/[id]">) {
  return (
    <>
      <Cabecalho titulo="Usuário" voltar={{ href: "/configuracao/usuarios", nome: "Usuários" }} />
      <Suspense fallback={<Skeleton className="mt-6 h-96 max-w-3xl rounded-xl" />}>
        {params.then(({ id }) => (
          <Formulario id={id} />
        ))}
      </Suspense>
    </>
  );
}

async function Formulario({ id }: { id: string }) {
  const eu = await exigirAdmin();
  const novo = id === NOVO;
  const [usuario, bases] = await Promise.all([
    novo ? null : lerUsuarioDaConfiguracao(id),
    listarBases(),
  ]);
  if (!usuario && !novo) notFound();
  return (
    <FormularioUsuario
      usuario={usuario}
      bases={bases.map(({ id, nome }) => ({ id, nome }))}
      souEu={usuario?.id === eu.id}
    />
  );
}
