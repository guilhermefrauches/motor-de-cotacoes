"use client";

import { CopyPlus, Info, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { salvarTabela } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { Secao } from "@/components/formulario/secao";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { OpcoesDaTabela } from "@/lib/configuracao/leitura";
import { conferir, NOVO } from "@/lib/configuracao/regras";
import {
  avisosDasFaixas,
  categoriaComErro,
  type DadosDaTabela,
  esquemaTabela,
  type FaixaEditada,
  mudarFim,
  proximaFaixa,
  type Situacao,
} from "@/lib/configuracao/tabela";
import { cn } from "@/lib/utils";
import { CabecalhoDasFaixas, LinhaDaFaixa } from "./faixa";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props {
  /** Null cria uma tabela nova, em branco ou copiada. */
  id: string | null;
  inicial: DadosDaTabela;
  opcoes: OpcoesDaTabela;
  listas: { id: string; nome: string }[];
  situacao: Situacao | null;
}

type ComChave<F> = F & { chave: number };

export function FormularioTabela(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ id, inicial, opcoes, listas, situacao }: Props) {
  const campo = useId();
  const [proximaChave, setProximaChave] = useState(inicial.faixas.length);
  const { dados, erros, mudar, recusar, enviar, ...envio } = useSalvar(
    {
      ...inicial,
      // Identifica a linha na tela: tirar uma do meio não pode misturar os campos das outras.
      faixas: inicial.faixas.map((f, chave): ComChave<FaixaEditada> => ({ ...f, chave })),
    },
    (d) => salvarTabela(id, d),
  );
  const [categoria, setCategoria] = useState(opcoes.categorias[0]?.id ?? "");
  const avisos = avisosDasFaixas(dados.faixas);
  const tipo = opcoes.categorias.find((c) => c.id === categoria)?.tipo_veiculo;
  const planos = opcoes.planos
    .filter((p) => p.tipo_veiculo === tipo)
    .map((p) => ({ ...p, atende: p.regionais.includes(dados.regional_id) }));
  const daCategoria = dados.faixas
    .map((faixa, indice) => ({ faixa, indice }))
    .filter(({ faixa }) => faixa.categoria_id === categoria);

  function salvar() {
    const { erros: campos } = conferir(esquemaTabela, dados);
    if (!campos) return enviar();
    recusar({ erro: "Confira os campos destacados. Nada foi salvo ainda.", campos });
    const comErro = categoriaComErro(campos, dados.faixas);
    if (comErro) setCategoria(comErro);
  }

  const mudarFaixa = (indice: number, novos: Partial<FaixaEditada>) =>
    mudar((d) => ({
      ...d,
      faixas: d.faixas.map((f, i) => (i === indice ? { ...f, ...novos } : f)),
    }));

  return (
    <form
      className="mt-6 grid gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      {id && situacao === "valendo" && (
        <Alert>
          <Info aria-hidden="true" />
          <AlertDescription className="grid justify-items-start gap-3 text-foreground">
            Esta tabela está valendo: o que você salvar muda a próxima cotação. Para um reajuste com
            data marcada, duplique para uma nova vigência.
            <BotaoDuplicar id={id} />
          </AlertDescription>
        </Alert>
      )}

      <Secao titulo="Vigência" className="lg:grid-cols-4">
        <Campo id={`${campo}-nome`} rotulo="Nome" erro={erros.nome} className="lg:col-span-2">
          <Input
            {...ajuda(`${campo}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={`${campo}-regional`} rotulo="Regional" erro={erros.regional_id}>
          <NativeSelect
            {...ajuda(`${campo}-regional`, { erro: erros.regional_id })}
            value={dados.regional_id}
            disabled={id !== null}
            onChange={(e) => mudar({ regional_id: e.target.value })}
          >
            <NativeSelectOption value="">Escolha a regional</NativeSelectOption>
            {opcoes.regionais.map((r) => (
              <NativeSelectOption key={r.id} value={r.id}>
                {r.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id={`${campo}-lista`} rotulo="Lista de veículos" erro={erros.lista_id}>
          <NativeSelect
            {...ajuda(`${campo}-lista`, { erro: erros.lista_id })}
            value={dados.lista_id}
            disabled={id !== null}
            onChange={(e) => mudar({ lista_id: e.target.value })}
          >
            <NativeSelectOption value="">Escolha a lista</NativeSelectOption>
            {listas.map((l) => (
              <NativeSelectOption key={l.id} value={l.id}>
                {l.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id={`${campo}-de`} rotulo="Vale a partir de" erro={erros.vigente_de}>
          <Input
            {...ajuda(`${campo}-de`, { erro: erros.vigente_de })}
            type="date"
            value={dados.vigente_de}
            onChange={(e) => mudar({ vigente_de: e.target.value })}
          />
        </Campo>
        <Campo
          id={`${campo}-ate`}
          rotulo="Vale até (opcional)"
          dica="Vazio: sem data para acabar"
          erro={erros.vigente_ate}
        >
          <Input
            {...ajuda(`${campo}-ate`, { dica: "sim", erro: erros.vigente_ate })}
            type="date"
            value={dados.vigente_ate}
            onChange={(e) => mudar({ vigente_ate: e.target.value })}
          />
        </Campo>
        <Campo
          id={`${campo}-adesao`}
          rotulo="Adesão padrão"
          dica="Vale nas faixas sem adesão própria"
          erro={erros.adesao_padrao_centavos}
        >
          <CampoDinheiro
            {...ajuda(`${campo}-adesao`, { dica: "sim", erro: erros.adesao_padrao_centavos })}
            valor={dados.adesao_padrao_centavos}
            aoMudar={(v) => mudar({ adesao_padrao_centavos: v })}
          />
        </Campo>
        {!id && (
          <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">
            Se a regional tiver duas tabelas valendo no mesmo dia, vale a que começou por último.
          </p>
        )}
      </Secao>

      <Secao titulo="Faixas de valor FIPE" className="block sm:block">
        <div role="group" aria-label="Categoria" className="flex flex-wrap gap-2">
          {opcoes.categorias.map((c) => {
            const indices = dados.faixas.flatMap((f, i) => (f.categoria_id === c.id ? [i] : []));
            const comErro = indices.some((i) =>
              Object.keys(erros).some((e) => e.startsWith(`faixas.${i}.`)),
            );
            const qtdAvisos = indices.filter((i) => avisos[i]).length;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={c.id === categoria}
                onClick={() => setCategoria(c.id)}
                className={cn(
                  "flex min-h-11 flex-wrap items-center gap-x-1.5 rounded-lg border px-3 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  c.id === categoria ? "border-noite bg-noite text-white" : "bg-card",
                  comErro && "border-destructive",
                )}
              >
                {c.nome}
                <span className={c.id === categoria ? "text-white/75" : "text-muted-foreground"}>
                  {indices.length}
                </span>
                {(comErro || qtdAvisos > 0) && (
                  <span className={cn("text-sm font-normal", c.id !== categoria && comErro && "text-destructive")}>
                    {comErro ? "com erro" : qtdAvisos === 1 ? "1 aviso" : `${qtdAvisos} avisos`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {erros.faixas && <p className="mt-3 text-destructive">{erros.faixas}</p>}

        {planos.length === 0 ? (
          <p className="mt-5 text-muted-foreground">
            Nenhum plano é para este tipo de veículo. Crie o plano antes de pôr preço aqui.
          </p>
        ) : (
          <>
            {daCategoria.length > 0 && <CabecalhoDasFaixas planos={planos} />}
            <ul className="mt-4 grid gap-4 lg:mt-2 lg:gap-2">
              {daCategoria.map(({ faixa, indice }, n) => (
                <LinhaDaFaixa
                  key={faixa.chave}
                  numero={n + 1}
                  faixa={faixa}
                  planos={planos}
                  erro={(nome) => erros[`faixas.${indice}.${nome}`]}
                  aviso={avisos[indice]}
                  aoMudar={(novos) => mudarFaixa(indice, novos)}
                  aoMudarFim={(fim) =>
                    mudar((d) => ({ ...d, faixas: mudarFim(d.faixas, indice, fim) }))
                  }
                  aoTirar={() =>
                    mudar((d) => ({ ...d, faixas: d.faixas.filter((_, i) => i !== indice) }))
                  }
                />
              ))}
            </ul>
            {daCategoria.length === 0 && (
              <p className="mt-5 text-muted-foreground">
                Nenhuma faixa: veículos desta categoria saem como fora da tabela.
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => {
                mudar((d) => ({
                  ...d,
                  faixas: [...d.faixas, { ...proximaFaixa(d.faixas, categoria), chave: proximaChave }],
                }));
                setProximaChave((c) => c + 1);
              }}
            >
              <Plus aria-hidden="true" />
              Adicionar faixa
            </Button>
          </>
        )}
      </Secao>

      <Rodape {...envio}>
        {id && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {situacao !== "valendo" && <BotaoDuplicar id={id} />}
            <Excluir
              cadastro="tabelas"
              id={id}
              nome={inicial.nome}
              motivoParaNao={
                situacao === "futura"
                  ? null
                  : "Já começou a valer, então fica no histórico. Para encerrar, preencha “Vale até”."
              }
            />
          </div>
        )}
      </Rodape>
    </form>
  );
}

function BotaoDuplicar({ id }: { id: string }) {
  return (
    <Button asChild variant="outline" className="no-underline!">
      <Link href={`/configuracao/tabelas/${NOVO}?copiar=${id}`}>
        <CopyPlus aria-hidden="true" />
        Duplicar para nova vigência
      </Link>
    </Button>
  );
}
