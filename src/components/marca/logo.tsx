import { cn } from "@/lib/utils";
import { Simbolo } from "./simbolo";

/** Símbolo com o nome. O tamanho acompanha a fonte do elemento. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.4em] text-2xl text-noite", className)}>
      <Simbolo className="size-[1.9em] shrink-0" />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-[1em] font-bold tracking-tight">Atalaia</span>
        <span className="mt-[0.35em] text-[0.46em] font-semibold whitespace-nowrap">
          Proteção Veicular
        </span>
      </span>
    </span>
  );
}
