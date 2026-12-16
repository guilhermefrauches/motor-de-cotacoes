"use client";

import { useState } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { formatarValor, lerDinheiro } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Props = Omit<
  React.ComponentProps<typeof InputGroupInput>,
  "value" | "onChange" | "onFocus" | "onBlur" | "type"
> & {
  valor: number | null;
  aoMudar: (centavos: number | null) => void;
  /** Com "%", 7,25 vira 725, que são os pontos-base. */
  unidade?: "R$" | "%" | "";
  /** Devolve NaN, e não vazio, quando o texto não é um valor: vazio pode ser uma escolha válida. */
  acusarIlegivel?: boolean;
};

/** Valor em reais. Guarda centavos e formata ao sair do campo. */
export function CampoDinheiro({ valor, aoMudar, unidade = "R$", acusarIlegivel, className, ...props }: Props) {
  // Só existe enquanto a pessoa digita, ou se o que ela escreveu não é um valor.
  const [rascunho, setRascunho] = useState<string | null>(null);
  const ilegivel = !!rascunho?.trim() && lerDinheiro(rascunho) === null;

  return (
    <InputGroup className={cn("h-11 bg-card md:h-10", className)}>
      {unidade && <InputGroupAddon>{unidade}</InputGroupAddon>}
      <InputGroupInput
        {...props}
        inputMode="decimal"
        autoComplete="off"
        aria-invalid={props["aria-invalid"] || ilegivel || undefined}
        value={rascunho ?? (valor === null ? "" : formatarValor(valor))}
        onFocus={(e) => {
          if (rascunho === null) setRascunho(e.target.value);
        }}
        onChange={(e) => {
          const texto = e.target.value.replace(/[^\d.,]/g, "");
          setRascunho(texto);
          const centavos = lerDinheiro(texto);
          aoMudar(centavos === null && acusarIlegivel && texto ? NaN : centavos);
        }}
        onBlur={() => {
          if (!ilegivel) setRascunho(null);
        }}
      />
    </InputGroup>
  );
}
