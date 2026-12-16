"use client";

import { CircleAlert, FileCheck2, LoaderCircle, MapPinned, Pencil } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { gerarCotacao, type RespostaAoGerar } from "@/app/(app)/cotacoes/acoes";
import { useAvisoAoSair } from "@/components/formulario/use-aviso-ao-sair";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  alternarAdicional,
  type Escolhas,
  montarEntrada,
  resumirResultado,
  SEM_ESCOLHAS,
} from "@/lib/cotacao/escolhas";
import { explicar, type Explicacao } from "@/lib/cotacao/explicar";
import { formatarDinheiro } from "@/lib/formato";
import { type Catalogo, cotar, CUPONS_ACEITOS } from "@/lib/motor";
import type { Negociacao } from "@/lib/negociacoes";
import { cn } from "@/lib/utils";
import { CartaoPlano } from "./cartao-plano";
import { TextoDaParticipacao } from "./participacao";

interface Props {
  negociacao: Negociacao;
  /** Recortado para este veículo. */
  catalogo: Catalogo;
  /** O dia da cotação, dado pelo servidor. */
  data: string;
}

/** Abrir a negociação de novo volta ao padrão; o botão voltar do navegador mantém os ajustes. */
export function Cotador(props: Props) {
  const { bfcacheId } = useRouter();
  return <Conteudo key={bfcacheId} {...props} />;
}

function Conteudo({ negociacao, catalogo, data }: Props) {
  const cupomId = useId();
  const [escolhas, setEscolhas] = useState<Escolhas>(SEM_ESCOLHAS);
  const [avisos, setAvisos] = useState<Record<string, string>>({});
  const { refresh } = useRouter();
  const [gerando, iniciar] = useTransition();
  const [falha, setFalha] = useState<RespostaAoGerar | null>(null);
  useAvisoAoSair(
    escolhas !== SEM_ESCOLHAS && !gerando,
    "Sair sem gerar a cotação? O plano e os ajustes escolhidos serão perdidos.",
  );

  const { finais, resultado } = useMemo(() => {
    const calcular = (e: Escolhas) =>
      cotar(montarEntrada(negociacao, data, e), catalogo, { detalhado: true });
    const resultado = calcular(escolhas);
    // Com um plano só, não há o que escolher.
    if (resultado.status === "ok" && resultado.planos.length === 1 && !escolhas.plano) {
      const finais = { ...escolhas, plano: resultado.planos[0].plano };
      return { finais, resultado: calcular(finais) };
    }
    return { finais: escolhas, resultado };
  }, [negociacao, data, escolhas, catalogo]);

  function gerar() {
    setFalha(null);
    iniciar(async () => {
      try {
        const resposta = await gerarCotacao(negociacao.id, finais, resumirResultado(resultado));
        setFalha(resposta);
        if (resposta.atualizar) refresh();
      } catch (erro) {
        // O redirecionamento para a cotação gravada também chega aqui.
        unstable_rethrow(erro);
        setFalha({
          erro: "Não foi possível gerar a cotação. Confira sua conexão e tente de novo.",
        });
      }
    });
  }

  if (resultado.status !== "ok") {
    return (
      <AvisoSemPreco
        explicacao={explicar(resultado, {
          valorFipe: negociacao.valor_fipe_centavos,
          categorias: catalogo.categorias,
        })}
        negociacaoId={negociacao.id}
        aoRegistrar={resultado.status === "fora_da_tabela" ? gerar : undefined}
        registrando={gerando}
        falha={falha?.erro}
      />
    );
  }

  function mudar(novas: Partial<Escolhas>) {
    setFalha(null);
    setEscolhas((antes) => ({ ...antes, ...novas }));
  }
  const { planos, participacao, cobra_rastreador } = resultado;
  const unico = planos.length === 1;
  const escolhido = planos.find((p) => p.selecionado);

  function alternar(plano: string, adicional: string) {
    const { marcados, retirados } = alternarAdicional(
      escolhas.adicionais[plano] ?? [],
      adicional,
      catalogo.adicionais,
    );
    const nome = (id: string) => catalogo.adicionais.find((a) => a.id === id)?.nome ?? id;
    setAvisos({
      ...avisos,
      [plano]:
        retirados.length > 0
          ? `Desmarcamos ${retirados.map(nome).join(" e ")}: não pode ir junto com ${nome(adicional)}.`
          : "",
    });
    mudar({ adicionais: { ...escolhas.adicionais, [plano]: marcados } });
  }

  function combinarAdesao(plano: string, centavos: number | null) {
    const adesoes = { ...escolhas.adesoes };
    if (centavos === null) delete adesoes[plano];
    else adesoes[plano] = centavos;
    mudar({ adesoes });
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h2 className="text-xl font-semibold text-noite">
            {unico ? "Plano disponível" : "Escolha o plano"}
          </h2>
          <p className="mt-1 text-muted-foreground">
            Participação em caso de evento: <TextoDaParticipacao participacao={participacao} />
            {unico ? "." : ", igual em todos os planos."}
          </p>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Cupom de desconto na mensalidade</legend>
          <div className="flex overflow-hidden rounded-lg border border-input bg-card">
            {[null, ...CUPONS_ACEITOS].map((pct) => (
              <label
                key={pct ?? 0}
                className={cn(
                  "flex min-h-11 flex-1 cursor-pointer items-center justify-center border-l border-input px-4 font-semibold first:border-l-0 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-focus-visible:ring-inset md:min-h-10",
                  escolhas.cupom_pct === pct ? "bg-noite text-white" : "hover:bg-muted",
                )}
              >
                <input
                  type="radio"
                  name={cupomId}
                  className="sr-only"
                  checked={escolhas.cupom_pct === pct}
                  onChange={() => mudar({ cupom_pct: pct })}
                />
                {pct === null ? "Sem" : `${pct}%`}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {cobra_rastreador && (
        <p className="flex items-start gap-2 rounded-lg border bg-card p-3">
          <MapPinned aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-noite" />
          Esse veículo precisa de rastreador. Avise o cliente antes de fechar.
        </p>
      )}

      <div className={cn("grid items-start gap-5", unico ? "max-w-xl" : "lg:grid-cols-2")}>
        {planos.map((plano) => (
          <CartaoPlano
            key={plano.plano}
            plano={plano}
            escolhido={plano.plano === escolhido?.plano}
            unico={unico}
            exclusivos={exclusivosDo(plano.servicos, planos)}
            cupom={escolhas.cupom_pct}
            aviso={avisos[plano.plano]}
            aoEscolher={() => mudar({ plano: plano.plano })}
            aoAlternar={(adicional) => alternar(plano.plano, adicional)}
            aoCombinarAdesao={(centavos) => combinarAdesao(plano.plano, centavos)}
          />
        ))}
      </div>

      {/* Fica à vista enquanto o vendedor ajusta. No celular, logo acima do menu. */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+1px+env(safe-area-inset-bottom))] z-10 grid gap-3 border-t bg-card px-4 py-3 shadow-[0_-4px_12px_rgb(20_40_75/0.08)] md:sticky md:inset-x-auto md:bottom-4 md:rounded-xl md:border md:px-6">
        {falha && <Falha texto={falha.erro} />}
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
          <div
            role="status"
            className="flex flex-1 items-end justify-between gap-8 md:justify-start"
          >
            {escolhido && (
              <>
                <p className="min-w-0">
                  <span className="block truncate text-sm text-muted-foreground">
                    Plano {escolhido.nome}
                  </span>
                  <span className="font-heading text-xl font-semibold text-noite">
                    {formatarDinheiro(escolhido.mensalidade_final_centavos)}
                  </span>
                  <span className="text-muted-foreground"> por mês</span>
                </p>
                <p className="max-md:text-right">
                  <span className="block text-sm text-muted-foreground">Adesão</span>
                  <span className="font-semibold">
                    {formatarDinheiro(escolhido.adesao_final_centavos)}
                  </span>
                </p>
              </>
            )}
          </div>
          <Button
            type="button"
            size="lg"
            className="max-md:w-full"
            disabled={!escolhido || gerando}
            onClick={gerar}
          >
            {gerando ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              escolhido && <FileCheck2 aria-hidden="true" />
            )}
            {gerando ? "Gerando" : escolhido ? "Gerar cotação" : "Escolha um plano para gerar"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Falha({ texto }: { texto: string }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertDescription>{texto}</AlertDescription>
    </Alert>
  );
}

/** Serviços que só este plano tem, escritos exatamente assim. */
function exclusivosDo(servicos: string[], planos: { servicos: string[] }[]): Set<string> {
  if (planos.length === 1) return new Set();
  return new Set(servicos.filter((s) => planos.filter((p) => p.servicos.includes(s)).length === 1));
}

function AvisoSemPreco({
  explicacao: { titulo, texto, corrigir },
  negociacaoId,
  aoRegistrar,
  registrando,
  falha,
}: {
  explicacao: Explicacao;
  negociacaoId: string;
  /** Só quando o veículo está fora da tabela: erro de cadastro não vira cotação. */
  aoRegistrar?: () => void;
  registrando: boolean;
  falha?: string;
}) {
  return (
    <section className="flex max-w-2xl gap-4 rounded-xl border bg-card p-5 sm:p-6">
      <CircleAlert aria-hidden="true" className="size-6 shrink-0 text-noite" />
      <div>
        <h2 className="text-xl font-semibold text-noite">{titulo}</h2>
        <p className="mt-1">{texto}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {aoRegistrar && (
            <Button type="button" disabled={registrando} onClick={aoRegistrar}>
              {registrando && <LoaderCircle aria-hidden="true" className="animate-spin" />}
              {registrando ? "Registrando" : "Registrar cotação sem preço"}
            </Button>
          )}
          {corrigir && (
            <Button asChild variant="outline">
              <Link href={`/negociacoes/${negociacaoId}/editar`}>
                <Pencil aria-hidden="true" />
                Corrigir dados
              </Link>
            </Button>
          )}
        </div>
        {falha && (
          <div className="mt-4">
            <Falha texto={falha} />
          </div>
        )}
      </div>
    </section>
  );
}
