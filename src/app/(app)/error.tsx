"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="rounded-xl border bg-card p-6">
      <h1 className="text-2xl font-semibold text-noite">Não foi possível carregar esta página</h1>
      <p className="mt-1 text-muted-foreground">
        Confira sua conexão e tente de novo. O que já foi salvo continua salvo.
      </p>
      <Button onClick={retry} className="mt-5">
        <RotateCw aria-hidden="true" />
        Tentar de novo
      </Button>
    </div>
  );
}
