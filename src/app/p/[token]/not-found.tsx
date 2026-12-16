import { Logo } from "@/components/marca/logo";

export default function NaoEncontrada() {
  return (
    <div className="overflow-hidden border bg-card sm:rounded-xl">
      <div className="bg-noite p-5 sm:p-8">
        <Logo className="text-2xl text-white" />
      </div>
      <div className="p-5 sm:p-8">
        <h1 className="text-2xl font-semibold text-noite">Não encontramos esta proposta</h1>
        <p className="mt-2">
          O link pode ter chegado incompleto. Copie de novo a partir da mensagem, ou peça outro a
          quem atendeu você.
        </p>
      </div>
    </div>
  );
}
