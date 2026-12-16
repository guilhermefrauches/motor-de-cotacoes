import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Rótulo, campo, dica e erro. O erro toma o lugar da dica. */
export function Campo({
  id,
  rotulo,
  dica,
  erro,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  dica?: string;
  erro?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {(erro || dica) && (
        <p
          id={`${id}-ajuda`}
          className={cn("text-sm", erro ? "text-destructive" : "text-muted-foreground")}
        >
          {erro || dica}
        </p>
      )}
    </div>
  );
}

/** Liga o campo ao texto de ajuda e marca o erro para o leitor de tela. */
export function ajuda(id: string, { dica, erro }: { dica?: string; erro?: string }) {
  return {
    id,
    "aria-describedby": erro || dica ? `${id}-ajuda` : undefined,
    "aria-invalid": erro ? (true as const) : undefined,
  };
}
