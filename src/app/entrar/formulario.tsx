"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { entrar } from "./acoes";

export function FormularioEntrar() {
  const [estado, acao, enviando] = useActionState(entrar, {});

  return (
    <form action={acao} className="mt-6 grid gap-4">
      {estado.erro && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{estado.erro}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="email">E-mail</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={estado.email}
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="senha">Senha</Label>
        <Input id="senha" name="senha" type="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" size="lg" className="mt-2" disabled={enviando}>
        {enviando && <LoaderCircle aria-hidden="true" className="animate-spin" />}
        {enviando ? "Entrando" : "Entrar"}
      </Button>
    </form>
  );
}
