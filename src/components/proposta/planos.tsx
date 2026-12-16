import { Check, CircleCheck, Plus } from "lucide-react";
import type { PlanoNoRetrato } from "@/lib/cotacao/retrato";
import { formatarDinheiro } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** O escolhido vem antes; os outros seguem na ordem do cadastro. */
export function PlanosDoRetrato({ planos }: { planos: PlanoNoRetrato[] }) {
  const ordenados = [...planos].sort((a, b) => Number(b.escolhido) - Number(a.escolhido));
  return (
    <div
      className={cn(
        "grid items-start gap-5",
        planos.length > 1 && "lg:grid-cols-2 print:grid-cols-2",
      )}
    >
      {ordenados.map((p) => (
        <Plano key={p.nome} plano={p} etiqueta={planos.length > 1} />
      ))}
    </div>
  );
}

function Plano({ plano: p, etiqueta }: { plano: PlanoNoRetrato; etiqueta: boolean }) {
  const contratados = p.adicionais.filter((a) => a.marcado);
  const semDesconto = p.mensalidade_original_centavos + p.adicionais_centavos;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border bg-card print:text-sm",
        p.escolhido && "border-farol ring-2 ring-farol",
      )}
    >
      <div className={cn("p-5 print:p-3", p.escolhido && "bg-farol-claro")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold text-noite">{p.nome}</h3>
            <p className="text-muted-foreground">{p.descricao}</p>
          </div>
          {p.escolhido && etiqueta && (
            <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-farol px-3 py-1 text-sm font-semibold text-noite">
              <CircleCheck aria-hidden="true" className="size-4" />
              Escolhido
            </span>
          )}
        </div>
        <p className="mt-4 print:mt-2">
          <span className="font-heading text-3xl font-semibold text-noite">
            {formatarDinheiro(p.mensalidade_final_centavos)}
          </span>
          <span className="text-muted-foreground"> por mês</span>
        </p>
        {p.cupom_pct !== null && (
          <p className="text-sm text-muted-foreground">
            De <s>{formatarDinheiro(semDesconto)}</s>, com {p.cupom_pct}% de desconto
          </p>
        )}
        <p className="mt-2">
          Adesão de <strong>{formatarDinheiro(p.adesao_final_centavos)}</strong>
          {p.adesao_final_centavos < p.adesao_original_centavos && (
            <span className="text-sm text-muted-foreground">
              {" "}
              (de <s>{formatarDinheiro(p.adesao_original_centavos)}</s>)
            </span>
          )}
        </p>
      </div>
      <div className="grid gap-4 border-t p-5 print:gap-2 print:p-3">
        {contratados.length > 0 && (
          <div>
            <h4 className="font-semibold">Adicionais já somados na mensalidade</h4>
            <ul className="mt-2 grid gap-1.5 print:mt-1 print:gap-0.5">
              {contratados.map((a) => (
                <li key={a.nome} className="flex items-start gap-2">
                  <Plus aria-hidden="true" className="mt-1 size-4 shrink-0" />
                  <span className="flex-1">{a.nome}</span>
                  <span className="text-muted-foreground">
                    {a.preco_centavos > 0 ? formatarDinheiro(a.preco_centavos) : "Sem custo"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h4 className="font-semibold">O que está incluído</h4>
          <ul className="mt-2 grid gap-1.5 print:mt-1 print:gap-0.5">
            {p.servicos.map((s) => (
              <li key={s} className="flex break-inside-avoid items-start gap-2">
                <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-sucesso" />
                <span className="min-w-0">{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
