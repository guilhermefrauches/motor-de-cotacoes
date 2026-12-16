import { CircleAlert, FilePlus2, MapPinned } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EnviarProposta } from "@/components/cotacao/enviar-proposta";
import { Validade } from "@/components/cotacao/lista";
import { TextoDaParticipacao } from "@/components/cotacao/participacao";
import { PlanosDoRetrato } from "@/components/proposta/planos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { explicar } from "@/lib/cotacao/explicar";
import type { Retrato } from "@/lib/cotacao/retrato";
import { type Cotacao, lerCotacao } from "@/lib/cotacoes";
import {
  formatarAno,
  formatarData,
  formatarDataHora,
  formatarDinheiro,
  formatarPlaca,
  hojeEmSaoPaulo,
} from "@/lib/formato";
import { lerEnvio, vendedorSemWhatsApp } from "@/lib/propostas";
import { exigirUsuario } from "@/lib/sessao";
import { linkWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Cotação" };

export default function Pagina({ params }: PageProps<"/cotacoes/[id]">) {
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
  const cotacao = await lerCotacao(id);
  if (!cotacao) notFound();
  const { retrato: r } = cotacao;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-noite">Cotação nº {cotacao.numero}</h1>
        <p className="mt-1">
          <Link
            href={`/negociacoes/${cotacao.negociacao_id}`}
            className="font-semibold text-noite underline underline-offset-4"
          >
            {r.cliente.nome}
          </Link>
          , {r.veiculo.marca} {r.veiculo.modelo}
        </p>
        <Validade ate={r.valida_ate} hoje={hojeEmSaoPaulo()} />
      </div>

      {r.status === "ok" && <AcoesDaProposta cotacao={cotacao} />}
      {r.status === "ok" ? <PlanosDoRetrato planos={r.planos} /> : <SemPreco retrato={r} />}
      <Detalhes retrato={r} criadaEm={cotacao.criada_em} />
    </div>
  );
}

async function AcoesDaProposta({ cotacao }: { cotacao: Cotacao }) {
  const { retrato: r, negociacao_id } = cotacao;
  if (!r.valida_ate) return null;

  // Vencida, não faz sentido mandar de novo: o caminho é cotar outra vez.
  if (r.valida_ate < hojeEmSaoPaulo()) {
    return (
      <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5">
        <p className="flex-1">Esta proposta venceu. Gere outra, com os preços de hoje.</p>
        <Button asChild>
          <Link href={`/negociacoes/${negociacao_id}`}>
            <FilePlus2 aria-hidden="true" />
            Cotar de novo
          </Link>
        </Button>
      </div>
    );
  }

  const [envio, semWhatsApp, cabecalhos] = await Promise.all([
    lerEnvio(cotacao.id),
    vendedorSemWhatsApp(negociacao_id),
    headers(),
  ]);
  if (!envio) return null;

  const protocolo = cabecalhos.get("x-forwarded-proto") ?? "http";
  const link = `${protocolo}://${cabecalhos.get("host")}/p/${envio.token}`;
  const primeiroNome = r.cliente.nome.split(/\s+/)[0];
  const mensagem = `Olá, ${primeiroNome}! Aqui está a sua proposta da Atalaia Proteção Veicular para o ${r.veiculo.marca} ${r.veiculo.modelo}: ${link}\n\nEla vale até ${formatarData(r.valida_ate)}. Qualquer dúvida, é só responder aqui.`;

  return (
    <div className="rounded-xl border bg-card p-5">
      <EnviarProposta
        cotacaoId={cotacao.id}
        link={link}
        whatsapp={linkWhatsApp(r.cliente.celular, mensagem)}
        enviadaEm={envio.enviada_em}
      />
      {semWhatsApp && (
        <p className="mt-3 flex items-start gap-2">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-noite" />
          A proposta está sem o botão de WhatsApp, porque o perfil do vendedor não tem número.
        </p>
      )}
    </div>
  );
}

function SemPreco({ retrato: r }: { retrato: Retrato }) {
  if (!r.motivo) return null;
  const { titulo, texto } = explicar(
    {
      status: "fora_da_tabela",
      regional: r.regional.id,
      tabela: r.tabela.id,
      categoria: r.categoria?.id ?? null,
      motivo: r.motivo,
      teto_centavos: r.teto_centavos,
      cobre_desde: r.cobre_desde,
    },
    { valorFipe: r.veiculo.valor_fipe_centavos, categorias: r.categoria ? [r.categoria] : [] },
  );
  return (
    <section className="flex max-w-2xl gap-4 rounded-xl border bg-card p-5 sm:p-6">
      <CircleAlert aria-hidden="true" className="size-6 shrink-0 text-noite" />
      <div>
        <h2 className="text-xl font-semibold text-noite">{titulo}</h2>
        <p className="mt-1">{texto}</p>
        <p className="mt-1 text-muted-foreground">
          Registrada sem preço, por isso não tem proposta para enviar.
        </p>
      </div>
    </section>
  );
}

function Detalhes({ retrato: r, criadaEm }: { retrato: Retrato; criadaEm: string }) {
  const { veiculo: v } = r;
  const linhas: [string, React.ReactNode][] = [
    ["Gerada em", `${formatarDataHora(criadaEm)}, por ${r.cotado_por.nome}`],
    ["Valor FIPE", formatarDinheiro(v.valor_fipe_centavos)],
    ["Ano do modelo", v.ano_modelo === null ? "Não informado" : formatarAno(v.ano_modelo)],
    ["Placa", v.placa ? formatarPlaca(v.placa) : "Não informada"],
    ["Regional", v.uf ? `${r.regional.nome} (circula em ${v.uf})` : r.regional.nome],
    ["Base", r.base.nome],
    ["Tabela de preços", r.tabela.nome],
    ["Categoria", r.categoria?.nome ?? "Não encontrada"],
  ];
  if (r.faixa) {
    const { de_centavos, ate_centavos } = r.faixa;
    linhas.push([
      "Faixa de valor",
      `${formatarDinheiro(de_centavos)} a ${formatarDinheiro(ate_centavos)}`,
    ]);
  }
  if (r.participacao) {
    linhas.push([
      "Participação",
      <TextoDaParticipacao key="participacao" participacao={r.participacao} />,
    ]);
  }

  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-noite">Dados da cotação</h2>
      <p className="text-sm text-muted-foreground">
        Gravados como estavam no dia. Se a tabela mudar, gere uma nova.
      </p>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {linhas.map(([nome, valor]) => (
          <div key={nome}>
            <dt className="text-sm text-muted-foreground">{nome}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {r.cobra_rastreador && (
        <p className="mt-4 flex items-start gap-2">
          <MapPinned aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-noite" />
          Esse veículo precisa de rastreador.
        </p>
      )}
    </section>
  );
}
