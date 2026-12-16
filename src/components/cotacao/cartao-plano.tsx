"use client";

import { Check, CircleCheck } from "lucide-react";
import { useId, useState } from "react";
import { Campo } from "@/components/formulario/campo";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { formatarDinheiro } from "@/lib/formato";
import type { PlanoCotadoDetalhado } from "@/lib/motor";
import { cn } from "@/lib/utils";

export function CartaoPlano({
  plano: p,
  escolhido,
  unico,
  exclusivos,
  cupom,
  aviso,
  aoEscolher,
  aoAlternar,
  aoCombinarAdesao,
}: {
  plano: PlanoCotadoDetalhado;
  escolhido: boolean;
  unico: boolean;
  exclusivos: Set<string>;
  cupom: number | null;
  aviso?: string;
  aoEscolher: () => void;
  aoAlternar: (adicional: string) => void;
  aoCombinarAdesao: (centavos: number | null) => void;
}) {
  const id = useId();
  const [todos, setTodos] = useState(false);
  const alterada = p.mensalidade_final_centavos !== p.mensalidade_original_centavos;
  const combinada = p.adesao_final_centavos !== p.adesao_original_centavos;

  return (
    <section
      aria-labelledby={`${id}-nome`}
      className={cn(
        "overflow-hidden rounded-xl border bg-card",
        escolhido && "border-farol ring-2 ring-farol",
      )}
    >
      <div className={cn("p-5", escolhido && "bg-farol-claro")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id={`${id}-nome`} className="text-xl font-semibold text-noite">
              {p.nome}
            </h3>
            <p className="text-muted-foreground">{p.descricao}</p>
          </div>
          {escolhido && !unico && (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-farol px-3 py-1 text-sm font-semibold text-noite">
              <CircleCheck aria-hidden="true" className="size-4" />
              Escolhido
            </span>
          )}
        </div>
        <p className="mt-4">
          <span className="font-heading text-3xl font-semibold text-noite">
            {formatarDinheiro(p.mensalidade_final_centavos)}
          </span>
          <span className="text-muted-foreground"> por mês</span>
        </p>
        {/* A linha existe sempre, para os dois planos continuarem alinhados. */}
        <p className="min-h-6 text-sm text-muted-foreground">
          {alterada || cupom ? (
            <>
              Tabela {formatarDinheiro(p.mensalidade_original_centavos)}
              {p.adicionais_centavos > 0 &&
                ` + ${formatarDinheiro(p.adicionais_centavos)} de adicionais`}
              {cupom && ` − ${cupom}% do cupom`}
            </>
          ) : (
            "Valor de tabela"
          )}
        </p>
        {!unico && (
          <Button
            type="button"
            variant={escolhido ? "outline" : "default"}
            className="mt-4 w-full"
            aria-pressed={escolhido}
            onClick={aoEscolher}
          >
            {escolhido && <Check aria-hidden="true" />}
            {escolhido ? `${p.nome} escolhido` : `Escolher ${p.nome}`}
          </Button>
        )}
      </div>

      <div className="grid gap-5 border-t p-5">
        <div>
          <Campo
            id={`${id}-adesao`}
            rotulo="Adesão"
            dica={
              combinada
                ? `Combinada. De tabela: ${formatarDinheiro(p.adesao_original_centavos)}.`
                : "Valor de tabela. Dá para combinar outro com o cliente."
            }
          >
            <CampoDinheiro
              id={`${id}-adesao`}
              aria-describedby={`${id}-adesao-ajuda`}
              valor={p.adesao_final_centavos}
              aoMudar={aoCombinarAdesao}
            />
          </Campo>
          {combinada && (
            <Button
              type="button"
              variant="link"
              className="h-9 px-0"
              onClick={() => aoCombinarAdesao(null)}
            >
              Voltar à adesão de tabela
            </Button>
          )}
        </div>

        {p.adicionais.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium">Adicionais</legend>
            {p.adicionais.map((a) => (
              <label
                key={a.adicional}
                className="flex min-h-11 cursor-pointer items-center gap-3 border-b py-1.5 last:border-b-0"
              >
                <Checkbox
                  checked={a.marcado}
                  onCheckedChange={() => aoAlternar(a.adicional)}
                  className="size-5"
                />
                <span className="flex-1">{a.nome}</span>
                <span className="shrink-0 text-muted-foreground">
                  {a.preco_centavos > 0 ? `+ ${formatarDinheiro(a.preco_centavos)}` : "Sem custo"}
                </span>
              </label>
            ))}
            <p role="status" className="text-sm text-muted-foreground">
              {aviso}
            </p>
          </fieldset>
        )}

        <div>
          <h4 className="text-sm font-medium">{p.qtd_servicos} serviços incluídos</h4>
          {exclusivos.size > 0 && (
            <p className="text-sm text-muted-foreground">
              Em negrito, o que muda de um plano para o outro.
            </p>
          )}
          <ul className="mt-2 grid gap-1.5">
            {p.servicos.map((servico) => (
              <li
                key={servico}
                className={cn(
                  "flex items-start gap-2",
                  !todos && !exclusivos.has(servico) && "max-lg:hidden",
                )}
              >
                <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-sucesso" />
                {exclusivos.has(servico) ? <strong>{servico}</strong> : <span>{servico}</span>}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="link"
            className="px-0 lg:hidden"
            aria-expanded={todos}
            onClick={() => setTodos(!todos)}
          >
            {todos
              ? "Ver menos"
              : `Ver ${exclusivos.size > 0 ? `os ${p.qtd_servicos}` : "os"} serviços`}
          </Button>
        </div>
      </div>
    </section>
  );
}
