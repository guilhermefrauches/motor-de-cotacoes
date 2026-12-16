import { CalendarClock, CircleAlert, MapPinned, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TextoDaParticipacao } from "@/components/cotacao/participacao";
import { Logo } from "@/components/marca/logo";
import { BotaoImprimir } from "@/components/proposta/botao-imprimir";
import { PlanosDoRetrato } from "@/components/proposta/planos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatarAno,
  formatarData,
  formatarDinheiro,
  formatarPlaca,
  hojeEmSaoPaulo,
} from "@/lib/formato";
import { lerPropostaPublica } from "@/lib/propostas";

const DESCRICAO = "Veja os planos, os valores e o que está incluído.";

export const metadata: Metadata = {
  title: "Sua proposta",
  description: DESCRICAO,
  // O link é só do cliente.
  robots: { index: false, follow: false },
  openGraph: {
    title: "Sua proposta de proteção veicular",
    description: DESCRICAO,
    siteName: "Atalaia Proteção Veicular",
    locale: "pt_BR",
  },
};

export default function Pagina({ params }: PageProps<"/p/[token]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 sm:px-6 sm:py-8 print:p-0">
      <Suspense fallback={<Skeleton className="h-dvh sm:rounded-xl" />}>
        {params.then(({ token }) => (
          <Proposta token={token} />
        ))}
      </Suspense>
    </main>
  );
}

async function Proposta({ token }: { token: string }) {
  const p = await lerPropostaPublica(token);
  if (!p) notFound();
  const { veiculo: v } = p;

  return (
    <article className="overflow-hidden bg-card max-sm:pb-24 sm:rounded-xl sm:border sm:shadow-sm print:border-0 print:pb-0 print:shadow-none">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 bg-noite p-5 text-white sm:p-8 print:p-5">
        <Logo className="text-2xl text-white sm:text-3xl" />
        <div className="sm:text-right">
          <h1 className="text-xl font-semibold">Proposta nº {p.numero}</h1>
          <p className="text-white/80">
            Feita em {formatarData(hojeEmSaoPaulo(new Date(p.criada_em)))}
          </p>
        </div>
      </header>

      {p.vencida && (
        <p className="flex items-start gap-3 bg-destructive px-5 py-4 font-semibold text-white sm:px-8">
          <CircleAlert aria-hidden="true" className="size-6 shrink-0" />
          Esta proposta venceu em {formatarData(p.valida_ate)}. Os valores podem ter mudado.
        </p>
      )}

      <div className="grid gap-6 p-5 sm:gap-8 sm:p-8 print:gap-4 print:px-0 print:py-4">
        {/* No celular, duas colunas: o preço precisa aparecer sem rolar. */}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:gap-y-4 print:grid-cols-3 print:gap-y-2">
          <Dado nome="Cliente" largo>
            {p.cliente}
          </Dado>
          <Dado nome="Veículo" largo>
            {v.marca} {v.modelo}
          </Dado>
          <Dado nome="Validade">
            {p.vencida ? "Venceu em" : "Até"} {formatarData(p.valida_ate)}
          </Dado>
          <Dado nome="Valor FIPE">{formatarDinheiro(v.valor_fipe_centavos)}</Dado>
          {v.ano_modelo !== null && <Dado nome="Ano">{formatarAno(v.ano_modelo)}</Dado>}
          {v.placa && <Dado nome="Placa">{formatarPlaca(v.placa)}</Dado>}
        </dl>

        <section>
          <h2 className="mb-4 text-xl font-semibold text-noite sm:text-2xl print:mb-2">
            {p.planos.length > 1 ? "Seu plano e a comparação" : "Seu plano"}
          </h2>
          <PlanosDoRetrato planos={p.planos} />
        </section>

        <section className="grid gap-3 rounded-xl bg-nevoa p-5 print:p-3">
          <p>
            <span className="font-semibold text-noite">Participação:</span>{" "}
            <TextoDaParticipacao participacao={p.participacao} />. É o que você paga se acontecer um
            evento coberto, como uma batida ou um roubo.
            {p.planos.length > 1 && " Vale o mesmo nos planos acima."}
          </p>
          {p.cobra_rastreador && (
            <p className="flex items-start gap-2">
              <MapPinned aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-noite" />
              Para este veículo, é preciso ter rastreador.
            </p>
          )}
        </section>

        <section className="flex flex-wrap items-center justify-between gap-5 border-t pt-6 print:pt-3">
          <div>
            <p className="text-sm text-muted-foreground">Quem atendeu você</p>
            <p className="text-lg font-semibold">{p.vendedor}</p>
            <p className="mt-1 flex items-center gap-2 text-muted-foreground">
              <CalendarClock aria-hidden="true" className="size-4" />
              {p.vencida
                ? "Peça uma proposta nova, com os valores de hoje."
                : `Responda até ${formatarData(p.valida_ate)} para manter estes valores.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 print:hidden">
            <BotaoImprimir />
            {p.whatsapp && (
              // No celular fica sempre à mão, no rodapé.
              <div className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-10 max-sm:border-t max-sm:bg-card max-sm:p-4 max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <Button asChild size="lg" className="max-sm:w-full">
                  <a href={p.whatsapp} target="_blank" rel="noopener noreferrer">
                    <MessageCircle aria-hidden="true" />
                    {p.vencida ? "Pedir nova proposta" : "Falar no WhatsApp"}
                  </a>
                </Button>
              </div>
            )}
          </div>
        </section>

        <footer className="text-sm text-muted-foreground">
          Atalaia Proteção Veicular é uma marca fictícia, criada para um teste técnico. Esta
          proposta não tem valor comercial.
        </footer>
      </div>
    </article>
  );
}

function Dado({
  nome,
  largo = false,
  children,
}: {
  nome: string;
  largo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={largo ? "max-sm:col-span-2 print:col-span-1" : undefined}>
      <dt className="text-sm text-muted-foreground">{nome}</dt>
      <dd className="font-semibold text-balance sm:text-lg print:text-base">{children}</dd>
    </div>
  );
}
