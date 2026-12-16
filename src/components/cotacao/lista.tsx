import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { CotacaoNaLista } from "@/lib/cotacoes";
import { formatarData, formatarDataHora, formatarDinheiro } from "@/lib/formato";

export function ListaDeCotacoes({
  cotacoes,
  hoje,
  comCliente = false,
}: {
  cotacoes: CotacaoNaLista[];
  hoje: string;
  comCliente?: boolean;
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {cotacoes.map((c) => (
        <li key={c.id}>
          <Link
            href={`/cotacoes/${c.id}`}
            className="flex items-center gap-3 p-4 outline-none hover:bg-muted/50 focus-visible:bg-muted"
          >
            <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 md:grid-cols-[1fr_11rem_13rem] md:items-center">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  Nº {c.numero}
                  {comCliente && `, ${c.cliente}`}
                </p>
                {comCliente && (
                  <p className="truncate text-muted-foreground">
                    {c.marca} {c.modelo}
                  </p>
                )}
                <p className="truncate text-sm text-muted-foreground">
                  {formatarDataHora(c.criada_em)}, por {c.cotado_por}
                </p>
              </div>
              <p>
                {c.mensalidade_final_centavos === null ? (
                  "Fora da tabela"
                ) : (
                  <>
                    <span className="font-semibold">
                      {formatarDinheiro(c.mensalidade_final_centavos)}
                    </span>{" "}
                    por mês
                    <span className="text-sm text-muted-foreground md:block">
                      {" "}
                      {c.planos.find((p) => p.escolhido)?.nome}
                    </span>
                  </>
                )}
              </p>
              <Validade ate={c.valida_ate} hoje={hoje} />
            </div>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Validade({ ate, hoje }: { ate: string | null; hoje: string }) {
  if (!ate) return <p className="text-muted-foreground">Sem proposta</p>;
  // R25: no último dia ainda vale.
  return ate < hoje ? (
    <p className="text-destructive">Venceu em {formatarData(ate)}</p>
  ) : (
    <p className="text-muted-foreground">Válida até {formatarData(ate)}</p>
  );
}
