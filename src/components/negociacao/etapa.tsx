import { Badge } from "@/components/ui/badge";
import { ETAPAS, type Etapa } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

const CORES: Partial<Record<Etapa, string>> = {
  venda: "bg-sucesso/10 text-sucesso",
  perdida: "bg-destructive/10 text-destructive",
};

export function EtiquetaDaEtapa({ etapa }: { etapa: Etapa }) {
  return (
    <Badge variant="secondary" className={cn("h-6 text-sm", CORES[etapa])}>
      {ETAPAS[etapa]}
    </Badge>
  );
}
