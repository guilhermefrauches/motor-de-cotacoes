import { cn } from "@/lib/utils";

/** Caixa de marcar ou de escolher, com a linha inteira tocável. */
export function Opcao({
  type,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { type: "checkbox" | "radio" }) {
  return (
    <label
      className={cn(
        "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
        props.checked ? "border-noite bg-muted" : "bg-card hover:bg-muted/50",
        className,
      )}
    >
      <input type={type} className="size-4 shrink-0 accent-noite" {...props} />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  );
}
