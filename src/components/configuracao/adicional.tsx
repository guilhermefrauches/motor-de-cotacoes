"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { salvarAdicional } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { Opcao } from "@/components/formulario/opcao";
import { Secao } from "@/components/formulario/secao";
import { Input } from "@/components/ui/input";
import type { Adicional } from "@/lib/configuracao/leitura";
import type { DadosDoAdicional } from "@/lib/configuracao/regras";
import { formatarDinheiro } from "@/lib/formato";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props {
  adicional: Adicional | null;
  outros: Adicional[];
}

export function FormularioAdicional(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ adicional, outros }: Props) {
  const id = useId();
  const inicial: DadosDoAdicional = {
    nome: adicional?.nome ?? "",
    preco_centavos: adicional?.preco_centavos ?? null,
    conflita_com: adicional?.conflita_com ?? [],
    aplicar_nos_planos: true,
  };
  const { dados, erros, mudar, enviar, ...envio } = useSalvar(inicial, (d) =>
    salvarAdicional(adicional?.id ?? null, d),
  );
  const ofertas = adicional?.ofertas ?? [];
  const diferentes = ofertas.filter((o) => o.preco_centavos !== dados.preco_centavos);
  const planos = [...new Set(ofertas.map((o) => o.plano))];
  const precos = [...new Set(diferentes.map((o) => formatarDinheiro(o.preco_centavos)))];

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Secao titulo="Adicional">
        <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome}>
          <Input
            {...ajuda(`${id}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={`${id}-preco`} rotulo="Preço por mês" erro={erros.preco_centavos}>
          <CampoDinheiro
            {...ajuda(`${id}-preco`, { erro: erros.preco_centavos })}
            valor={dados.preco_centavos}
            aoMudar={(v) => mudar({ preco_centavos: v })}
          />
        </Campo>
        {ofertas.length > 0 ? (
          <div className="grid gap-3 sm:col-span-2">
            <Opcao
              type="checkbox"
              checked={dados.aplicar_nos_planos}
              onChange={(e) => mudar({ aplicar_nos_planos: e.target.checked })}
            >
              <span className="font-semibold">Aplicar este preço nos planos</span>
              <span className="block text-sm text-muted-foreground">
                {planos.join(", ")}: {ofertas.length} combinações de plano e regional.
              </span>
            </Opcao>
            {dados.preco_centavos !== null && diferentes.length > 0 && (
              <p role="status" className="text-sm">
                {dados.aplicar_nos_planos
                  ? `Ao salvar, o preço muda em ${diferentes.length} de ${ofertas.length}.`
                  : `A cotação continua cobrando ${precos.join(" ou ")} em ${diferentes.length} de ${ofertas.length}. Para mudar só em alguns, edite em Planos.`}
              </p>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground sm:col-span-2">
            Nenhum plano oferece este adicional ainda. Inclua em Planos.
          </p>
        )}
      </Secao>
      {outros.length > 0 && (
        <Secao titulo="Não pode ir junto com" className="block sm:block">
          <p className="mb-4 text-muted-foreground">
            O vendedor não consegue marcar os dois no mesmo plano. Vale nos dois sentidos.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {outros.map((o) => (
              <Opcao
                key={o.id}
                type="checkbox"
                checked={dados.conflita_com.includes(o.id)}
                onChange={(e) =>
                  mudar({
                    conflita_com: e.target.checked
                      ? [...dados.conflita_com, o.id]
                      : dados.conflita_com.filter((x) => x !== o.id),
                  })
                }
              >
                {o.nome}
              </Opcao>
            ))}
          </div>
        </Secao>
      )}
      <Rodape {...envio}>
        {adicional && (
          <Excluir
            cadastro="adicionais"
            id={adicional.id}
            nome={adicional.nome}
            motivoParaNao={
              planos.length > 0 ? `Não dá para excluir: em uso por ${planos.join(", ")}.` : null
            }
          />
        )}
      </Rodape>
    </form>
  );
}
