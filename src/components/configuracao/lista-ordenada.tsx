"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

interface Opcao {
  id: string;
  nome: string;
}

/** Itens em ordem, com subir, descer, tirar e acrescentar. Sem arrastar, para servir no celular. */
export function ListaOrdenada<T>({
  itens,
  idDe,
  opcoes,
  novo,
  rotuloDeNovo,
  aoMudar,
  children,
}: {
  itens: T[];
  idDe: (item: T) => string;
  /** Tudo o que pode entrar na lista. */
  opcoes: Opcao[];
  novo: (id: string) => T;
  rotuloDeNovo: string;
  aoMudar: (itens: T[]) => void;
  /** O campo próprio de cada item. */
  children: (item: T, indice: number, mudar: (item: T) => void) => React.ReactNode;
}) {
  const base = useId();
  const nomes = new Map(opcoes.map((o) => [o.id, o.nome]));
  const disponiveis = opcoes.filter((o) => !itens.some((i) => idDe(i) === o.id));

  function trocar(indice: number, com: number, sentido: "subir" | "descer") {
    const novos = [...itens];
    [novos[indice], novos[com]] = [novos[com], novos[indice]];
    aoMudar(novos);
    // A linha muda de lugar e perderia o foco: assim dá para tocar ou apertar várias vezes.
    const id = `${base}-${idDe(itens[indice])}`;
    requestAnimationFrame(() => {
      const botao = document.getElementById(`${id}-${sentido}`) as HTMLButtonElement | null;
      const outro = document.getElementById(`${id}-${sentido === "subir" ? "descer" : "subir"}`);
      (botao?.disabled ? outro : botao)?.focus();
    });
  }

  return (
    <div className="grid gap-3">
      {itens.length > 0 && (
        <ol className="divide-y rounded-lg border">
          {itens.map((item, i) => {
            const id = idDe(item);
            const nome = nomes.get(id) ?? id;
            return (
              <li
                key={id}
                className="grid items-center gap-x-3 gap-y-2 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_auto]"
              >
                <span className="min-w-0 break-words">{nome}</span>
                {children(item, i, (mudado) =>
                  aoMudar(itens.map((x, j) => (j === i ? mudado : x))),
                )}
                <div className="flex justify-end gap-1">
                  <Button
                    id={`${base}-${id}-subir`}
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={i === 0}
                    aria-label={`Subir ${nome}`}
                    onClick={() => trocar(i, i - 1, "subir")}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    id={`${base}-${id}-descer`}
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={i === itens.length - 1}
                    aria-label={`Descer ${nome}`}
                    onClick={() => trocar(i, i + 1, "descer")}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive"
                    aria-label={`Tirar ${nome}`}
                    onClick={() => aoMudar(itens.filter((_, j) => j !== i))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {disponiveis.length > 0 && (
        <NativeSelect
          aria-label={rotuloDeNovo}
          className="md:max-w-md"
          value=""
          onChange={(e) => {
            if (e.target.value) aoMudar([...itens, novo(e.target.value)]);
          }}
        >
          <NativeSelectOption value="">{rotuloDeNovo}</NativeSelectOption>
          {disponiveis.map((o) => (
            <NativeSelectOption key={o.id} value={o.id}>
              {o.nome}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </div>
  );
}
