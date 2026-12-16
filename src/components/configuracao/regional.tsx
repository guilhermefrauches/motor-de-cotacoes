"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { salvarRegional } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Opcao } from "@/components/formulario/opcao";
import { Secao } from "@/components/formulario/secao";
import { Input } from "@/components/ui/input";
import type { Regional } from "@/lib/configuracao/leitura";
import { UFS } from "@/lib/configuracao/regras";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props {
  regional: Regional | null;
  outras: Regional[];
  uso: string | null;
}

export function FormularioRegional(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ regional, outras, uso }: Props) {
  const id = useId();
  const { dados, erros, mudar, enviar, ...envio } = useSalvar(
    { nome: regional?.nome ?? "", ufs: regional?.ufs ?? [] },
    (d) => salvarRegional(regional?.id ?? null, d),
  );
  const donaDe = (uf: string) => outras.find((r) => r.ufs.includes(uf))?.nome;
  const transferidos = dados.ufs.filter(donaDe);

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Secao titulo="Regional">
        <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome}>
          <Input
            {...ajuda(`${id}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
      </Secao>
      <Secao titulo="Estados" className="block sm:block">
        <p className="mb-4 text-muted-foreground">
          Cada estado fica em uma regional só. O estado onde o veículo circula decide a tabela de
          preços.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {UFS.map((uf) => (
            <Opcao
              key={uf}
              type="checkbox"
              checked={dados.ufs.includes(uf)}
              onChange={(e) =>
                mudar({
                  ufs: e.target.checked ? [...dados.ufs, uf] : dados.ufs.filter((u) => u !== uf),
                })
              }
            >
              <span className="font-semibold">{uf}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {donaDe(uf) ?? (regional?.ufs.includes(uf) ? "" : "Livre")}
              </span>
            </Opcao>
          ))}
        </div>
        {transferidos.length > 0 && (
          <p role="status" className="mt-4 font-semibold">
            Ao salvar, muda de regional:{" "}
            {transferidos.map((uf) => `${uf} (sai de ${donaDe(uf)})`).join(", ")}.
          </p>
        )}
        {dados.ufs.length === 0 && (
          <p className="mt-4 text-muted-foreground">
            Sem estados, esta regional não aparece em nenhuma cotação.
          </p>
        )}
      </Secao>
      <Rodape {...envio}>
        {regional && (
          <Excluir
            cadastro="regionais"
            id={regional.id}
            nome={regional.nome}
            motivoParaNao={uso && `Não dá para excluir: em uso por ${uso}.`}
            consequencia="Os estados dela ficam sem regional e deixam de ser cotados até irem para outra."
          />
        )}
      </Rodape>
    </form>
  );
}
