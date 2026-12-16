import { Logo } from "@/components/marca/logo";

export default function Pagina() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <h1>
        <Logo className="text-4xl" />
      </h1>
    </main>
  );
}
