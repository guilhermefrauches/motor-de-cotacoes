"use client";

import { useId, useState } from "react";
import { ajuda, Campo } from "@/components/formulario/campo";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ComposicaoEditada } from "@/lib/configuracao/regras";
import { ListaOrdenada } from "./lista-ordenada";

export interface Cadastros {
  servicos: { id: string; nome: string }[];
  adicionais: { id: string; nome: string; preco_centavos: number }[];
}

/** O que o plano inclui e oferece em uma regional. */
export function Composicao({
  composicao,
  outras,
  servicos,
  adicionais,
  erro,
  aoMudar,
}: Cadastros & {
  composicao: ComposicaoEditada;
  /** De onde dá para copiar. */
  outras: (ComposicaoEditada & { nome: string })[];
  erro: (caminho: string) => string | undefined;
  aoMudar: (novos: Partial<ComposicaoEditada>) => void;
}) {
  const id = useId();
  const [copiada, setCopiada] = useState("");
  return (
    <>
      {outras.length > 0 && (
        <Campo
          id={`${id}-copiar`}
          rotulo="Copiar de outra regional"
          dica={copiada ? `Copiado de ${copiada}. Falta salvar.` : "Troca a lista toda desta regional"}
          className="md:max-w-md"
        >
          <NativeSelect
            {...ajuda(`${id}-copiar`, { dica: "sim" })}
            value=""
            onChange={(e) => {
              const origem = outras.find((r) => r.regional_id === e.target.value);
              if (!origem) return;
              aoMudar({ servicos: origem.servicos, adicionais: origem.adicionais });
              setCopiada(origem.nome);
            }}
          >
            <NativeSelectOption value="">Escolha a regional</NativeSelectOption>
            {outras.map((r) => (
              <NativeSelectOption key={r.regional_id} value={r.regional_id}>
                {r.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
      )}
      <div>
        <h3 className="mb-1 font-semibold text-noite">Serviços ({composicao.servicos.length})</h3>
        <p className="mb-3 text-sm text-muted-foreground">
          Aparecem na cotação e na proposta nesta ordem, com o detalhe depois do nome.
        </p>
        <ListaOrdenada
          itens={composicao.servicos}
          idDe={(s) => s.servico_id}
          opcoes={servicos}
          rotuloDeNovo="Incluir serviço"
          novo={(servico_id) => ({ servico_id, detalhe: "" })}
          aoMudar={(novos) => aoMudar({ servicos: novos })}
        >
          {(s, _, mudar) => (
            <Input
              aria-label={`Detalhe de ${servicos.find((x) => x.id === s.servico_id)?.nome}`}
              placeholder="Detalhe (opcional)"
              maxLength={200}
              value={s.detalhe}
              onChange={(e) => mudar({ ...s, detalhe: e.target.value })}
              autoComplete="off"
            />
          )}
        </ListaOrdenada>
      </div>
      <div>
        <h3 className="mb-1 font-semibold text-noite">
          Adicionais oferecidos ({composicao.adicionais.length})
        </h3>
        <p className="mb-3 text-sm text-muted-foreground">
          É este preço que a cotação soma, por mês.
        </p>
        <ListaOrdenada
          itens={composicao.adicionais}
          idDe={(a) => a.adicional_id}
          opcoes={adicionais}
          rotuloDeNovo="Oferecer adicional"
          novo={(adicional_id) => ({
            adicional_id,
            preco_centavos: adicionais.find((a) => a.id === adicional_id)?.preco_centavos ?? null,
          })}
          aoMudar={(novos) => aoMudar({ adicionais: novos })}
        >
          {(a, i, mudar) => {
            const problema = erro(`adicionais.${i}.preco_centavos`);
            return (
              <div>
                <CampoDinheiro
                  aria-label={`Preço de ${adicionais.find((x) => x.id === a.adicional_id)?.nome}`}
                  aria-invalid={!!problema || undefined}
                  valor={a.preco_centavos}
                  aoMudar={(v) => mudar({ ...a, preco_centavos: v })}
                />
                {problema && <p className="mt-1 text-sm text-destructive">{problema}</p>}
              </div>
            );
          }}
        </ListaOrdenada>
      </div>
    </>
  );
}
