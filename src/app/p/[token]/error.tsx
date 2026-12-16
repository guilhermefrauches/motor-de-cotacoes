"use client";

import { Button } from "@/components/ui/button";

export default function Erro({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-xl p-5 sm:py-12">
      <div role="alert" className="rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-semibold text-noite">Não foi possível abrir a proposta</h1>
        <p className="mt-2">Confira sua conexão e tente de novo.</p>
        <Button onClick={retry} className="mt-5">
          Tentar de novo
        </Button>
      </div>
    </main>
  );
}
