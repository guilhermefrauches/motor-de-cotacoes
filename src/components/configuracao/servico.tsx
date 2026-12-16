"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { salvarServico } from "@/app/(app)/configuracao/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Secao } from "@/components/formulario/secao";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Servico } from "@/lib/configuracao/leitura";
import { type DadosDoServico, TIPOS_DE_SERVICO } from "@/lib/configuracao/regras";
import { Excluir, Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

export function FormularioServico(props: { servico: Servico | null }) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ servico }: { servico: Servico | null }) {
  const id = useId();
  const inicial: DadosDoServico = {
    nome: servico?.nome ?? "",
    tipo: servico?.tipo ?? "assistencia",
    descricao: servico?.descricao ?? "",
  };
  const { dados, erros, mudar, enviar, ...envio } = useSalvar(inicial, (d) =>
    salvarServico(servico?.id ?? null, d),
  );
  const planos = servico?.planos ?? [];

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Secao titulo="Serviço">
        <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome}>
          <Input
            {...ajuda(`${id}-nome`, { erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={`${id}-tipo`} rotulo="Tipo" erro={erros.tipo}>
          <NativeSelect
            {...ajuda(`${id}-tipo`, { erro: erros.tipo })}
            value={dados.tipo}
            onChange={(e) => mudar({ tipo: e.target.value as DadosDoServico["tipo"] })}
          >
            {Object.entries(TIPOS_DE_SERVICO).map(([valor, nome]) => (
              <NativeSelectOption key={valor} value={valor}>
                {nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo
          id={`${id}-descricao`}
          rotulo="Descrição (opcional)"
          dica="Só para consulta interna. Na cotação aparecem o nome e o detalhe de cada plano."
          erro={erros.descricao}
          className="sm:col-span-2"
        >
          <Textarea
            {...ajuda(`${id}-descricao`, { dica: "sim", erro: erros.descricao })}
            value={dados.descricao}
            onChange={(e) => mudar({ descricao: e.target.value })}
            rows={3}
          />
        </Campo>
        {servico && (
          <p className="text-muted-foreground sm:col-span-2">
            {planos.length > 0
              ? `Incluído em: ${planos.join(", ")}.`
              : "Nenhum plano inclui este serviço ainda. Inclua em Planos."}
          </p>
        )}
      </Secao>
      <Rodape {...envio}>
        {servico && (
          <Excluir
            cadastro="servicos"
            id={servico.id}
            nome={servico.nome}
            motivoParaNao={
              planos.length > 0 ? `Não dá para excluir: em uso por ${planos.join(", ")}.` : null
            }
          />
        )}
      </Rodape>
    </form>
  );
}
