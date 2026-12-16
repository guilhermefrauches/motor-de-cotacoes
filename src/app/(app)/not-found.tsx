import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NaoEncontrada() {
  return (
    <div className="rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold text-noite">Não encontramos essa página</h1>
      <p className="mt-1 text-muted-foreground">
        O endereço pode estar errado, ou o registro é de outro vendedor.
      </p>
      <Button asChild className="mt-5">
        <Link href="/negociacoes">Ver negociações</Link>
      </Button>
    </div>
  );
}
