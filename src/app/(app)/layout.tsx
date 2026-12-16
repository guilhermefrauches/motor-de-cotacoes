import { LogOut } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { sair } from "@/app/entrar/acoes";
import { Menu } from "@/components/layout/menu";
import { Logo } from "@/components/marca/logo";
import { Button } from "@/components/ui/button";
import { exigirUsuario } from "@/lib/sessao";

export default function LayoutDoApp({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between gap-4 bg-noite px-4 py-3 text-white md:sticky md:top-0 md:h-dvh md:flex-col md:items-stretch md:justify-start md:gap-8 md:p-5 print:hidden">
        <Link
          href="/negociacoes"
          className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-farol"
        >
          <Logo className="text-xl text-white md:text-2xl" />
        </Link>
        <Suspense>
          <MenuDoUsuario />
        </Suspense>
        <div className="flex items-center gap-2 md:mt-auto md:justify-between">
          <Suspense>
            <QuemEntrou />
          </Suspense>
          <form action={sair}>
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Sair"
              title="Sair"
              className="text-white hover:bg-white/10 hover:text-white"
            >
              <LogOut aria-hidden="true" />
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 md:px-8 md:py-8">
        {children}
      </main>
    </div>
  );
}

async function MenuDoUsuario() {
  const usuario = await exigirUsuario();
  return <Menu admin={usuario.papel === "admin"} />;
}

async function QuemEntrou() {
  const usuario = await exigirUsuario();
  return (
    <p className="text-right text-sm leading-tight md:text-left">
      <span className="block max-w-[9rem] truncate font-semibold">{usuario.nome}</span>
      <span className="text-white/75">{usuario.papel === "admin" ? "Administrador" : "Vendedor"}</span>
    </p>
  );
}
