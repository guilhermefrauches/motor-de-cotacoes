"use client";

import { CircleAlert, CircleCheck, Copy, KeyRound, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import {
  type AcessoCriado,
  criarUsuario,
  redefinirSenha,
  salvarUsuario,
} from "@/app/(app)/configuracao/usuarios/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { Opcao } from "@/components/formulario/opcao";
import { Secao } from "@/components/formulario/secao";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { PAPEIS } from "@/lib/configuracao/regras";
import type { UsuarioDaConfiguracao } from "@/lib/configuracao/usuarios";
import { formatarCelular } from "@/lib/formato";
import { Rodape } from "./rodape";
import { useSalvar } from "./use-salvar";

interface Props {
  usuario: UsuarioDaConfiguracao | null;
  bases: { id: string; nome: string }[];
  /** É o perfil de quem está com a tela aberta. */
  souEu: boolean;
}

export function FormularioUsuario(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function Formulario({ usuario, bases, souEu }: Props) {
  const id = useId();
  const [criado, setCriado] = useState<AcessoCriado | null>(null);
  const { dados, erros, mudar, enviar, ...envio } = useSalvar(
    {
      nome: usuario?.nome ?? "",
      email: usuario?.email ?? "",
      papel: usuario?.papel ?? ("vendedor" as const),
      base_id: usuario?.base_id ?? "",
      whatsapp: formatarCelular(usuario?.whatsapp ?? ""),
      ativo: usuario?.ativo ?? true,
    },
    async ({ email, ativo, ...perfil }) => {
      if (usuario) return salvarUsuario(usuario.id, { ...perfil, ativo });
      const resposta = await criarUsuario({ ...perfil, email });
      if ("erro" in resposta) return resposta;
      setCriado(resposta);
      return null;
    },
  );

  if (criado) {
    return (
      <div className="mt-6 grid max-w-3xl gap-5">
        <Secao titulo="Acesso criado" className="block sm:block">
          <Acesso {...criado} />
        </Secao>
        <Button asChild size="lg" className="sm:justify-self-start">
          <Link href="/configuracao/usuarios">Voltar para Usuários</Link>
        </Button>
      </div>
    );
  }

  return (
    <form
      className="mt-6 grid max-w-3xl gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <Secao titulo="Pessoa">
        <Campo id={`${id}-nome`} rotulo="Nome" erro={erros.nome} dica="Aparece na proposta">
          <Input
            {...ajuda(`${id}-nome`, { dica: "sim", erro: erros.nome })}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo
          id={`${id}-email`}
          rotulo="E-mail para entrar"
          dica={usuario ? "Não muda depois de criado" : undefined}
          erro={erros.email}
        >
          <Input
            {...ajuda(`${id}-email`, { dica: usuario ? "sim" : undefined, erro: erros.email })}
            type="email"
            readOnly={!!usuario}
            className={usuario ? "bg-muted" : undefined}
            value={dados.email}
            onChange={(e) => mudar({ email: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo
          id={`${id}-whatsapp`}
          rotulo="WhatsApp"
          dica="Opcional. O cliente fala por ele ao abrir a proposta"
          erro={erros.whatsapp}
        >
          <Input
            {...ajuda(`${id}-whatsapp`, { dica: "sim", erro: erros.whatsapp })}
            type="tel"
            inputMode="tel"
            value={dados.whatsapp}
            onChange={(e) => mudar({ whatsapp: formatarCelular(e.target.value) })}
            autoComplete="off"
          />
        </Campo>
      </Secao>
      <Secao titulo="Acesso">
        <Campo
          id={`${id}-papel`}
          rotulo="Perfil"
          dica={
            souEu
              ? "Só outro administrador muda o seu perfil"
              : dados.papel === "admin"
                ? "Vê tudo e altera a Configuração"
                : "Vê só as próprias negociações e cotações"
          }
          erro={erros.papel}
        >
          <NativeSelect
            {...ajuda(`${id}-papel`, { dica: "sim", erro: erros.papel })}
            disabled={souEu}
            value={dados.papel}
            onChange={(e) => mudar({ papel: e.target.value as keyof typeof PAPEIS })}
          >
            {Object.entries(PAPEIS).map(([valor, nome]) => (
              <NativeSelectOption key={valor} value={valor}>
                {nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        <Campo
          id={`${id}-base`}
          rotulo="Base"
          dica={dados.papel === "admin" ? "Opcional para administrador" : "Vale para as novas negociações"}
          erro={erros.base_id}
        >
          <NativeSelect
            {...ajuda(`${id}-base`, { dica: "sim", erro: erros.base_id })}
            value={dados.base_id}
            onChange={(e) => mudar({ base_id: e.target.value })}
          >
            <NativeSelectOption value="">
              {dados.papel === "admin" ? "Nenhuma" : "Escolha a base"}
            </NativeSelectOption>
            {bases.map((b) => (
              <NativeSelectOption key={b.id} value={b.id}>
                {b.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Campo>
        {usuario && !souEu && (
          <div className="grid gap-3 sm:col-span-2">
            <Opcao
              type="checkbox"
              checked={dados.ativo}
              onChange={(e) => mudar({ ativo: e.target.checked })}
            >
              <span className="font-semibold">Pode entrar no sistema</span>
            </Opcao>
            {usuario.ativo && !dados.ativo && (
              <p role="status" className="font-semibold">
                Ao salvar, {usuario.nome} perde o acesso na hora. As negociações e cotações
                continuam guardadas.
              </p>
            )}
          </div>
        )}
      </Secao>
      <Rodape {...envio}>
        {usuario && !souEu && <NovaSenha id={usuario.id} nome={usuario.nome} />}
      </Rodape>
    </form>
  );
}

function NovaSenha({ id, nome }: { id: string; nome: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [acesso, setAcesso] = useState<AcessoCriado | null>(null);
  const [gerando, iniciar] = useTransition();

  function gerar() {
    setErro(null);
    iniciar(async () => {
      try {
        const resposta = await redefinirSenha(id);
        if ("erro" in resposta) setErro(resposta.erro);
        else setAcesso(resposta);
      } catch {
        setErro("Não foi possível confirmar a troca. Confira sua conexão e gere de novo.");
      }
    });
  }

  return (
    <Dialog
      onOpenChange={() => {
        setErro(null);
        setAcesso(null);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <KeyRound aria-hidden="true" />
          Gerar nova senha
        </Button>
      </DialogTrigger>
      {/* Tocar fora não pode fechar: a senha não aparece de novo. */}
      <DialogContent onInteractOutside={(e) => acesso && e.preventDefault()}>
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg font-semibold text-noite">
            {acesso ? "Senha trocada" : `Gerar nova senha para ${nome}?`}
          </DialogTitle>
          <DialogDescription className="text-base">
            {acesso
              ? "A senha anterior não funciona mais."
              : "A senha atual deixa de funcionar. Você recebe a nova para repassar."}
          </DialogDescription>
        </DialogHeader>
        {erro && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}
        {acesso ? (
          <>
            <Acesso {...acesso} />
            <DialogClose asChild>
              <Button type="button">Já guardei</Button>
            </DialogClose>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </DialogClose>
            <Button type="button" disabled={gerando} onClick={gerar}>
              {gerando && <LoaderCircle aria-hidden="true" className="animate-spin" />}
              Gerar senha
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** E-mail e senha para repassar, com cópia dos dois de uma vez. */
function Acesso({ email, senha }: AcessoCriado) {
  const [copia, setCopia] = useState<"pronta" | "feita" | "falhou">("pronta");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(`E-mail: ${email}\nSenha: ${senha}`);
      setCopia("feita");
      setTimeout(() => setCopia("pronta"), 2500);
    } catch {
      setCopia("falhou");
    }
  }

  return (
    <div className="grid gap-4">
      <p role="status" className="font-semibold">
        Anote ou copie agora: esta senha não aparece de novo.
      </p>
      <dl className="grid gap-3">
        <div>
          <dt className="text-sm text-muted-foreground">E-mail</dt>
          <dd className="break-all">{email}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Senha</dt>
          <dd className="font-mono text-lg font-semibold select-all">{senha}</dd>
        </div>
      </dl>
      <Button type="button" variant="outline" className="sm:justify-self-start" onClick={copiar}>
        {copia === "feita" ? <CircleCheck aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span role="status">{copia === "feita" ? "Copiado" : "Copiar e-mail e senha"}</span>
      </Button>
      {copia === "falhou" && (
        <p className="text-sm text-destructive">
          O navegador não deixou copiar. Selecione a senha acima.
        </p>
      )}
    </div>
  );
}
