"use client";

import { Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { salvarPlano } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Opcao } from "@/components/formulario/opcao";
import { Secao } from "@/components/formulario/secao";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Regional } from "@/lib/configuracao/leitura";
import {
  type ComposicaoEditada,
  conferir,
  type DadosDoPlano,
  esquemaPlano,
} from "@/lib/configuracao/regras";
import type { TipoVeiculo } from "@/lib/motor";
import { TIPOS } from "@/lib/rotulos";
import { cn } from "@/lib/utils";
import { type Cadastros, Composicao } from "./composicao";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props extends Cadastros {
  id: string | null;
  inicial: DadosDoPlano;
  regionais: Regional[];
  /** Faixas em que o plano tem mensalidade. */
  faixas: number;
}

/** A tela guarda também as regionais desmarcadas, para remarcar sem perder a composição. */
type Regionalizada = ComposicaoEditada & { atende: boolean };
const soAsQueAtende = (regionais: Regionalizada[]) => regionais.filter((r) => r.atende);

export function FormularioPlano(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ id, inicial, regionais, servicos, adicionais, faixas }: Props) {
  const campo = useId();
  const { dados, erros, mudar, recusar, enviar, ...envio } = useSalvar(
    {
      ...inicial,
      regionais: regionais.map((r): Regionalizada => {
        const composicao = inicial.regionais.find((c) => c.regional_id === r.id);
        return {
          ...(composicao ?? { regional_id: r.id, servicos: [], adicionais: [] }),
          atende: !!composicao,
        };
      }),
    },
    (d) => salvarPlano(id, { ...d, regionais: soAsQueAtende(d.regionais) }),
  );
  const [aberta, setAberta] = useState(
    dados.regionais.find((r) => r.atende)?.regional_id ?? regionais[0]?.id ?? "",
  );
  const regional = dados.regionais.find((r) => r.regional_id === aberta);
  const nomeDa = (regionalId: string) => regionais.find((r) => r.id === regionalId)?.nome ?? "";
  // O servidor recebe só as regionais atendidas, então os erros vêm com a posição nessa lista.
  const indice = soAsQueAtende(dados.regionais).findIndex((r) => r.regional_id === aberta);

  function salvar() {
    const atendidas = soAsQueAtende(dados.regionais);
    const { erros: campos } = conferir(esquemaPlano, { ...dados, regionais: atendidas });
    if (!campos) return enviar();
    recusar({ erro: "Confira os campos destacados. Nada foi salvo ainda.", campos });
    const posicao = Object.keys(campos)
      .map((c) => /^regionais\.(\d+)\./.exec(c)?.[1])
      .find((p) => p !== undefined);
    if (posicao !== undefined) setAberta(atendidas[Number(posicao)].regional_id);
  }

  const mudarRegional = (novos: Partial<Regionalizada>) =>
    mudar((d) => ({
      ...d,
      regionais: d.regionais.map((r) => (r.regional_id === aberta ? { ...r, ...novos } : r)),
    }));

  return (
    <form
      className="mt-6 grid max-w-4xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      {id && faixas === 0 && (
        <Alert>
          <Info aria-hidden="true" />
          <AlertDescription className="text-foreground">
            Este plano ainda não tem preço, então não aparece na cotação. Ponha as mensalidades dele
            em Tabelas de preço.
          </AlertDescription>
        </Alert>
      )}
      <Secao titulo="Plano">
        <Campo id={`${campo}-nome`} rotulo="Nome" erro={erros.nome}>
          <Input
            {...ajuda(`${campo}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={`${campo}-descricao`} rotulo="Frase de apresentação" erro={erros.descricao}>
          <Input
            {...ajuda(`${campo}-descricao`, { erro: erros.descricao })}
            value={dados.descricao}
            onChange={(e) => mudar({ descricao: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo
          id={`${campo}-tipo`}
          rotulo="Tipo de veículo"
          dica={faixas > 0 ? "Não muda porque o plano já tem preço nas tabelas" : undefined}
          erro={erros.tipo_veiculo}
        >
          <NativeSelect
            {...ajuda(`${campo}-tipo`, {
              dica: faixas > 0 ? "sim" : undefined,
              erro: erros.tipo_veiculo,
            })}
            disabled={faixas > 0}
            value={dados.tipo_veiculo}
            onChange={(e) => mudar({ tipo_veiculo: e.target.value as TipoVeiculo })}
          >
            {Object.entries(TIPOS).map(([valor, nome]) => (
              <NativeSelectOption key={valor} value={valor}>
                {nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo
          id={`${campo}-ordem`}
          rotulo="Ordem na cotação"
          dica="O menor número aparece primeiro"
          erro={erros.ordem}
        >
          <Input
            {...ajuda(`${campo}-ordem`, { dica: "sim", erro: erros.ordem })}
            inputMode="numeric"
            value={dados.ordem ?? ""}
            onChange={(e) => {
              const digitos = e.target.value.replace(/\D/g, "").slice(0, 4);
              mudar({ ordem: digitos ? Number(digitos) : null });
            }}
            autoComplete="off"
          />
        </Campo>
      </Secao>

      <Secao titulo="O que inclui em cada regional" className="block sm:block">
        <div role="group" aria-label="Regional" className="flex flex-wrap gap-2">
          {dados.regionais.map((r) => (
            <button
              key={r.regional_id}
              type="button"
              aria-pressed={r.regional_id === aberta}
              onClick={() => setAberta(r.regional_id)}
              className={cn(
                "min-h-11 rounded-lg border px-3 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                r.regional_id === aberta ? "border-noite bg-noite text-white" : "bg-card",
              )}
            >
              {nomeDa(r.regional_id)}
              {!r.atende && <span className="font-normal opacity-75"> (não atende)</span>}
            </button>
          ))}
        </div>

        {regional && (
          // Trocar de regional troca a lista inteira: os campos não herdam o que se digitava.
          <div key={aberta} className="mt-5 grid gap-5">
            <Opcao
              type="checkbox"
              checked={regional.atende}
              onChange={(e) => mudarRegional({ atende: e.target.checked })}
            >
              <span className="font-semibold">Vender este plano na regional {nomeDa(aberta)}</span>
            </Opcao>
            {!regional.atende && regional.servicos.length + regional.adicionais.length > 0 && (
              <p role="status" className="font-semibold">
                Ao salvar, os serviços e adicionais desta regional são apagados deste plano.
              </p>
            )}
            {regional.atende && (
              <Composicao
                composicao={regional}
                outras={dados.regionais
                  .filter((r) => r.regional_id !== aberta && r.servicos.length > 0)
                  .map((r) => ({ ...r, nome: nomeDa(r.regional_id) }))}
                servicos={servicos}
                adicionais={adicionais}
                erro={(caminho) => erros[`regionais.${indice}.${caminho}`]}
                aoMudar={mudarRegional}
              />
            )}
          </div>
        )}
      </Secao>

      <Rodape {...envio}>
        {id && (
          <Excluir
            cadastro="planos"
            id={id}
            nome={inicial.nome}
            motivoParaNao={
              faixas > 0
                ? `Não dá para excluir: tem preço em ${faixas} ${faixas === 1 ? "faixa" : "faixas"} das tabelas. Para parar de vender, desmarque as regionais.`
                : null
            }
            consequencia="A lista de serviços e adicionais dele também é apagada. As cotações já geradas não mudam."
          />
        )}
      </Rodape>
    </form>
  );
}
