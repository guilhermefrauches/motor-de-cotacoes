import { cn } from "@/lib/utils";

export function Secao({
  titulo,
  children,
  className,
}: {
  titulo: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <fieldset className="min-w-0 rounded-xl border bg-card p-4 pt-3 sm:p-6 sm:pt-4">
      <legend className="float-left mb-4 w-full font-heading text-lg font-semibold text-noite">
        {titulo}
      </legend>
      <div className={cn("clear-both grid gap-4 sm:grid-cols-2", className)}>{children}</div>
    </fieldset>
  );
}
