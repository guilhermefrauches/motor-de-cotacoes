"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BotaoImprimir() {
  return (
    <Button type="button" variant="outline" size="lg" onClick={() => window.print()}>
      <Printer aria-hidden="true" />
      Imprimir ou salvar em PDF
    </Button>
  );
}
