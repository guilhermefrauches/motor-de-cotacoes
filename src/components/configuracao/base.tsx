"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { salvarBase } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Opcao } from "@/components/formulario/opcao";
import { Secao } from "@/components/formulario/secao";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Base, Regional } from "@/lib/configuracao/leitura";
import { type DadosDaBase, PUBLICOS } from "@/lib/configuracao/regras";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props {
  base: Base | null;
  regionais: Regional[];
  uso: string | null;
}

export function FormularioBase(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ base, regionais, uso }: Props) {
  const id = useId();
  const inicial: DadosDaBase = {
    nome: base?.nome ?? "",
    publico: base?.publico ?? "interno",
    regionais: base?.regionais ?? [],
  };
  const { dados, erros, mudar, enviar, ...envio } = useSalvar(inicial, (d) =>
    salvarBase(base?.id ?? null, d),
  );

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Secao titulo="Base">
        <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome}>
          <Input
            {...ajuda(`${id}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={`${id}-publico`} rotulo="Público" erro={erros.publico}>
          <NativeSelect
            {...ajuda(`${id}-publico`, { erro: erros.publico })}
            value={dados.publico}
            onChange={(e) => mudar({ publico: e.target.value as DadosDaBase["publico"] })}
          >
            {Object.entries(PUBLICOS).map(([valor, nome]) => (
              <NativeSelectOption key={valor} value={valor}>
                {nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
      </Secao>
      <Secao titulo="Regionais que atende" className="block sm:block">
        <div className="grid gap-2 sm:grid-cols-2">
          {regionais.map((r) => (
            <Opcao
              key={r.id}
              type="checkbox"
              checked={dados.regionais.includes(r.id)}
              onChange={(e) =>
                mudar({
                  regionais: e.target.checked
                    ? [...dados.regionais, r.id]
                    : dados.regionais.filter((x) => x !== r.id),
                })
              }
            >
              <span className="font-semibold">{r.nome}</span>
              <span className="block text-sm text-muted-foreground">
                {r.ufs.join(", ") || "Nenhum estado"}
              </span>
            </Opcao>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {erros.regionais ? (
            <span className="text-destructive">{erros.regionais}</span>
          ) : (
            "Quem atende uma regional só cota sem informar o estado."
          )}
        </p>
      </Secao>
      <Rodape {...envio}>
        {base && (
          <Excluir
            cadastro="bases"
            id={base.id}
            nome={base.nome}
            motivoParaNao={uso && `Não dá para excluir: em uso por ${uso}.`}
          />
        )}
      </Rodape>
    </form>
  );
}
