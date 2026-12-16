"use client";

import { ChevronsUpDown, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { filtrar } from "@/lib/filtrar";
import { normalizar } from "@/lib/motor/normalizar";
import { cn } from "@/lib/utils";

export interface Opcao {
  codigo: string;
  nome: string;
}

/** Lista com busca por texto. As opções só são carregadas quando ela abre. */
export function CampoBusca({
  valor,
  vazio,
  busca,
  carregar,
  aoEscolher,
  aoFalhar,
  aceitaTexto = false,
  disabled,
  ...aria
}: {
  id: string;
  valor: string;
  /** Texto do campo sem escolha. */
  vazio: string;
  busca: string;
  carregar: () => Promise<Opcao[]>;
  aoEscolher: (opcao: Opcao) => void;
  aoFalhar?: () => void;
  /** Deixa usar o que foi digitado, mesmo fora da lista. */
  aceitaTexto?: boolean;
  disabled?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [opcoes, setOpcoes] = useState<Opcao[] | null>(null);
  // Fechar e abrir de novo não pode deixar chegar a resposta da vez anterior.
  const vez = useRef(0);

  async function abrir(sim: boolean) {
    const minhaVez = ++vez.current;
    setAberto(sim);
    if (!sim) return;
    setTexto("");
    setOpcoes(null);
    try {
      const lista = await carregar();
      if (vez.current === minhaVez) setOpcoes(lista);
    } catch {
      if (vez.current !== minhaVez) return;
      if (aceitaTexto) return setOpcoes([]);
      setAberto(false);
      aoFalhar?.();
    }
  }

  function escolher(opcao: Opcao) {
    vez.current++;
    setAberto(false);
    aoEscolher(opcao);
  }

  const { visiveis, total } = filtrar(opcoes ?? [], texto);
  const digitado = texto.trim();
  const ofereceTexto =
    aceitaTexto &&
    digitado !== "" &&
    !visiveis.some((o) => normalizar(o.nome) === normalizar(digitado));

  return (
    <Popover open={aberto} onOpenChange={abrir}>
      <PopoverTrigger
        {...aria}
        type="button"
        disabled={disabled}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:min-h-10 md:text-sm"
      >
        <span className={cn("min-w-0 break-words", !valor && "text-muted-foreground")}>
          {valor || vazio}
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={busca}
            aria-label={busca}
            value={texto}
            onValueChange={setTexto}
          />
          <CommandList className="max-h-[min(18rem,40dvh)] p-1">
            {opcoes === null ? (
              <p role="status" className="flex items-center gap-2 p-3 text-muted-foreground">
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                Carregando
              </p>
            ) : (
              <>
                {visiveis.map((o) => (
                  <Item
                    key={o.codigo || o.nome}
                    valor={o.codigo || o.nome}
                    aoEscolher={() => escolher(o)}
                  >
                    {o.nome}
                  </Item>
                ))}
                {ofereceTexto && (
                  <Item
                    valor={`digitado:${digitado}`}
                    aoEscolher={() => escolher({ codigo: "", nome: digitado })}
                  >
                    Usar “{digitado}”
                  </Item>
                )}
                {visiveis.length === 0 && !ofereceTexto && (
                  <p role="status" className="p-3 text-muted-foreground">
                    {aceitaTexto && !digitado
                      ? "Digite o nome."
                      : "Nada encontrado com esse texto."}
                  </p>
                )}
                {total > visiveis.length && (
                  <p className="p-3 text-muted-foreground">
                    Mais {total - visiveis.length}. Digite para encontrar.
                  </p>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function Item({
  valor,
  aoEscolher,
  children,
}: {
  valor: string;
  aoEscolher: () => void;
  children: React.ReactNode;
}) {
  return (
    <CommandItem
      value={valor}
      onSelect={aoEscolher}
      className="min-h-11 text-base md:min-h-9 md:text-sm"
    >
      {children}
    </CommandItem>
  );
}
