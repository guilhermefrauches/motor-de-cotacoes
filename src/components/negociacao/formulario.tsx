"use client";

import { Bike, Car, CircleAlert, LoaderCircle, Truck, type LucideIcon } from "lucide-react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { salvarNegociacao, type RespostaAoSalvar } from "@/app/(app)/negociacoes/acoes";
import { ajuda, Campo } from "@/components/formulario/campo";
import { CampoBusca, type Opcao } from "@/components/formulario/campo-busca";
import { CampoDinheiro } from "@/components/formulario/campo-dinheiro";
import { useAvisoAoSair } from "@/components/formulario/use-aviso-ao-sair";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  anoDoCodigo,
  buscarPreco,
  type ItemFipe,
  listarAnos,
  listarMarcas,
  listarModelos,
} from "@/lib/fipe";
import { ANO_ZERO_KM, formatarAno, formatarCelular, formatarPlaca } from "@/lib/formato";
import type { TipoVeiculo } from "@/lib/motor";
import { normalizar } from "@/lib/motor/normalizar";
import type { CampoDaNegociacao, DadosDaNegociacao } from "@/lib/negociacao";
import type { Negociacao, OpcoesDoFormulario } from "@/lib/negociacoes";
import { TIPOS } from "@/lib/rotulos";
import { cn } from "@/lib/utils";

const ICONES: Record<TipoVeiculo, LucideIcon> = { carro: Car, moto: Bike, caminhao: Truck };
const ANO_MAIS_ANTIGO = 1950;

interface Props {
  negociacao?: Negociacao;
  opcoes: OpcoesDoFormulario;
  anoAtual: number;
  baseId: string;
  escolheBase: boolean;
}

/** Cada "Nova negociação" começa vazia; só o botão voltar do navegador traz a tela como estava. */
export function FormularioNegociacao(props: Props) {
  const { bfcacheId } = useRouter();
  return <Formulario key={bfcacheId} {...props} />;
}

function dadosIniciais(n: Negociacao | undefined, baseId: string): DadosDaNegociacao {
  return {
    cliente_nome: n?.cliente_nome ?? "",
    cliente_celular: formatarCelular(n?.cliente_celular ?? ""),
    cliente_email: n?.cliente_email ?? "",
    tipo: n?.tipo ?? "carro",
    marca: n?.marca ?? "",
    modelo: n?.modelo ?? "",
    ano_modelo: n?.ano_modelo ?? null,
    valor_fipe_centavos: n?.valor_fipe_centavos ?? null,
    uf: n?.uf ?? "",
    placa: formatarPlaca(n?.placa ?? ""),
    base_id: baseId,
  };
}

function Formulario({ negociacao, opcoes, anoAtual, baseId, escolheBase }: Props) {
  const prefixo = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const [dados, setDados] = useState(() => dadosIniciais(negociacao, baseId));
  const [resposta, setResposta] = useState<RespostaAoSalvar | null>(null);
  const [salvando, iniciar] = useTransition();
  const [alterado, setAlterado] = useState(false);
  useAvisoAoSair(alterado && !salvando, "Sair sem salvar? O que você preencheu será perdido.");

  function mudar(novos: Partial<DadosDaNegociacao>) {
    setDados((antes) => ({ ...antes, ...novos }));
    setAlterado(true);
    // O erro some do campo assim que ele muda.
    setResposta((r) => {
      if (!r?.campos) return null;
      const campos = { ...r.campos };
      for (const campo of Object.keys(novos)) delete campos[campo as CampoDaNegociacao];
      return Object.keys(campos).length > 0 ? { ...r, campos } : null;
    });
  }

  function enviar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    iniciar(async () => {
      try {
        const nova = await salvarNegociacao(negociacao?.id ?? null, dados);
        setResposta(nova);
        // Depois de a tela marcar os erros, leva ao primeiro.
        requestAnimationFrame(() =>
          formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(),
        );
      } catch (falha) {
        // O redirecionamento ao salvar também chega aqui, e precisa seguir adiante.
        unstable_rethrow(falha);
        setResposta({ erro: "Não foi possível salvar. Nada foi perdido, tente de novo." });
      }
    });
  }

  const erros = resposta?.campos ?? {};
  const id = (campo: CampoDaNegociacao) => `${prefixo}-${campo}`;
  const base = opcoes.bases.find((b) => b.id === dados.base_id);
  const ufObrigatoria = base?.qtd_regionais !== 1;
  const dicaDaUf = ufObrigatoria ? undefined : "Sem o estado, vale a regional da sua base.";

  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="mt-6 grid max-w-3xl gap-5">
      <Secao titulo="Cliente">
        <Campo
          id={id("cliente_nome")}
          rotulo="Nome"
          erro={erros.cliente_nome}
          className="sm:col-span-2"
        >
          <Input
            {...ajuda(id("cliente_nome"), { erro: erros.cliente_nome })}
            value={dados.cliente_nome}
            onChange={(e) => mudar({ cliente_nome: e.target.value })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={id("cliente_celular")} rotulo="Celular" erro={erros.cliente_celular}>
          <Input
            {...ajuda(id("cliente_celular"), { erro: erros.cliente_celular })}
            type="tel"
            inputMode="tel"
            placeholder="(11) 98765-4321"
            value={dados.cliente_celular}
            onChange={(e) => mudar({ cliente_celular: formatarCelular(e.target.value) })}
            autoComplete="off"
          />
        </Campo>
        <Campo id={id("cliente_email")} rotulo="E-mail (opcional)" erro={erros.cliente_email}>
          <Input
            {...ajuda(id("cliente_email"), { erro: erros.cliente_email })}
            type="email"
            value={dados.cliente_email}
            onChange={(e) => mudar({ cliente_email: e.target.value })}
            autoComplete="off"
          />
        </Campo>
      </Secao>

      <Veiculo dados={dados} erros={erros} id={id} anoAtual={anoAtual} mudar={mudar} />

      <Secao titulo="Circulação">
        <Campo
          id={id("uf")}
          rotulo={ufObrigatoria ? "Estado onde circula" : "Estado onde circula (opcional)"}
          dica={dicaDaUf}
          erro={erros.uf}
        >
          <NativeSelect
            {...ajuda(id("uf"), { dica: dicaDaUf, erro: erros.uf })}
            value={dados.uf}
            onChange={(e) => mudar({ uf: e.target.value })}
          >
            <NativeSelectOption value="">
              {ufObrigatoria ? "Escolha o estado" : "Não informado"}
            </NativeSelectOption>
            {opcoes.regionais.map((r) => (
              <NativeSelectOptGroup key={r.nome} label={r.nome}>
                {r.ufs.map((uf) => (
                  <NativeSelectOption key={uf} value={uf}>
                    {uf}
                  </NativeSelectOption>
                ))}
              </NativeSelectOptGroup>
            ))}
          </NativeSelect>
        </Campo>
        <Campo id={id("placa")} rotulo="Placa (opcional)" erro={erros.placa}>
          <Input
            {...ajuda(id("placa"), { erro: erros.placa })}
            value={dados.placa}
            onChange={(e) => mudar({ placa: e.target.value.toUpperCase() })}
            onBlur={() => setDados((d) => ({ ...d, placa: formatarPlaca(d.placa) }))}
            maxLength={8}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
        </Campo>
        {escolheBase && (
          <Campo id={id("base_id")} rotulo="Base" erro={erros.base_id}>
            <NativeSelect
              {...ajuda(id("base_id"), { erro: erros.base_id })}
              value={dados.base_id}
              onChange={(e) => mudar({ base_id: e.target.value })}
            >
              <NativeSelectOption value="">Escolha a base</NativeSelectOption>
              {opcoes.bases.map((b) => (
                <NativeSelectOption key={b.id} value={b.id}>
                  {b.nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Campo>
        )}
      </Secao>

      {resposta && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden="true" />
          <AlertDescription>{resposta.erro}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" size="lg" disabled={salvando} className="sm:justify-self-start">
        {salvando && <LoaderCircle aria-hidden="true" className="animate-spin" />}
        {salvando ? "Salvando" : "Salvar"}
      </Button>
    </form>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border bg-card p-4 pt-3 sm:p-6 sm:pt-4">
      <legend className="float-left mb-4 w-full font-heading text-lg font-semibold text-noite">
        {titulo}
      </legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const semValor = { ano_modelo: null, valor_fipe_centavos: null };
const paraOpcoes = (itens: ItemFipe[]): Opcao[] =>
  itens.map((i) => ({ codigo: i.code, nome: i.name }));

/** Acha na FIPE o item que já está escolhido, para continuar dele ao corrigir uma negociação. */
function acharCodigo(itens: ItemFipe[], nome: string): string {
  const item = itens.find((i) => normalizar(i.name) === normalizar(nome));
  if (!item) throw new Error(`"${nome}" não está na FIPE`);
  return item.code;
}

async function buscarSugestoes(tipo: string, marca?: string): Promise<Opcao[]> {
  const busca = new URLSearchParams(marca === undefined ? { tipo } : { tipo, marca });
  const resposta = await fetch(`/negociacoes/sugestoes?${busca}`);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  const nomes: string[] = await resposta.json();
  return nomes.map((nome) => ({ codigo: "", nome }));
}

function Veiculo({
  dados,
  erros,
  id,
  anoAtual,
  mudar,
}: {
  dados: DadosDaNegociacao;
  erros: Partial<Record<CampoDaNegociacao, string>>;
  id: (campo: CampoDaNegociacao) => string;
  anoAtual: number;
  mudar: (novos: Partial<DadosDaNegociacao>) => void;
}) {
  const tipo = dados.tipo as TipoVeiculo;
  const { marca, modelo, ano_modelo: ano } = dados;
  const [modo, setModo] = useState<"fipe" | "manual" | "falhou">("fipe");
  const [referencia, setReferencia] = useState("");
  const [buscandoPreco, setBuscandoPreco] = useState(false);
  // Trocar o veículo com uma busca em andamento descarta a resposta dela.
  const busca = useRef(0);
  const manual = modo !== "fipe";

  function trocar(novos: Partial<DadosDaNegociacao>) {
    busca.current++;
    setBuscandoPreco(false);
    setReferencia("");
    mudar(novos);
  }

  async function codigos() {
    const codigoDaMarca = acharCodigo(await listarMarcas(tipo), marca);
    const codigoDoModelo = acharCodigo(await listarModelos(tipo, codigoDaMarca), modelo);
    return [codigoDaMarca, codigoDoModelo] as const;
  }

  async function escolherAno({ codigo }: Opcao) {
    trocar({ ano_modelo: anoDoCodigo(codigo), valor_fipe_centavos: null });
    const minhaBusca = busca.current;
    setBuscandoPreco(true);
    try {
      const preco = await buscarPreco(tipo, ...(await codigos()), codigo);
      if (busca.current !== minhaBusca) return;
      mudar({ valor_fipe_centavos: preco.valor_centavos });
      setReferencia(preco.referencia);
    } catch {
      if (busca.current === minhaBusca) setModo("falhou");
    }
    if (busca.current === minhaBusca) setBuscandoPreco(false);
  }

  const dicaDoValor = buscandoPreco
    ? "Buscando na FIPE"
    : referencia && `Tabela FIPE de ${referencia}. Dá para corrigir à mão.`;

  return (
    <Secao titulo="Veículo">
      <div
        role="radiogroup"
        aria-label="Tipo do veículo"
        className="grid grid-cols-3 gap-2 sm:col-span-2"
      >
        {(Object.keys(TIPOS) as TipoVeiculo[]).map((t) => {
          const Icone = ICONES[t];
          return (
            <label
              key={t}
              className={cn(
                "flex min-h-12 cursor-pointer flex-col items-center justify-center gap-x-2 rounded-lg py-1.5 sm:flex-row border border-input px-2 font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                tipo === t ? "border-noite bg-noite text-white" : "bg-card hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name={id("tipo")}
                className="sr-only"
                checked={tipo === t}
                onChange={() => trocar({ tipo: t, marca: "", modelo: "", ...semValor })}
              />
              <Icone aria-hidden="true" className="size-5 shrink-0" />
              {TIPOS[t]}
            </label>
          );
        })}
      </div>

      {modo === "falhou" && (
        <Alert className="sm:col-span-2">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="text-foreground">
            Não deu para buscar na FIPE agora. Preencha à mão: o que você já escolheu continua aqui.
          </AlertDescription>
        </Alert>
      )}

      <Campo id={id("marca")} rotulo="Marca" erro={erros.marca}>
        <CampoBusca
          key={`marca-${manual}`}
          {...ajuda(id("marca"), { erro: erros.marca })}
          valor={marca}
          vazio="Escolha a marca"
          busca="Buscar marca"
          aceitaTexto={manual}
          carregar={async () =>
            manual ? buscarSugestoes(tipo) : paraOpcoes(await listarMarcas(tipo))
          }
          aoFalhar={() => setModo("falhou")}
          aoEscolher={({ nome }) => {
            if (nome !== marca) trocar({ marca: nome, modelo: "", ...semValor });
          }}
        />
      </Campo>
      <Campo id={id("modelo")} rotulo="Modelo" erro={erros.modelo}>
        <CampoBusca
          key={`modelo-${manual}`}
          {...ajuda(id("modelo"), { erro: erros.modelo })}
          valor={modelo}
          vazio={marca ? "Escolha o modelo" : "Escolha antes a marca"}
          busca="Buscar modelo"
          aceitaTexto={manual}
          disabled={!marca}
          carregar={async () =>
            manual
              ? buscarSugestoes(tipo, marca)
              : paraOpcoes(
                  await listarModelos(tipo, acharCodigo(await listarMarcas(tipo), marca)),
                )
          }
          aoFalhar={() => setModo("falhou")}
          aoEscolher={({ nome }) => {
            if (nome !== modelo) trocar({ modelo: nome, ...semValor });
          }}
        />
      </Campo>

      <Campo id={id("ano_modelo")} rotulo="Ano do modelo" erro={erros.ano_modelo}>
        {manual ? (
          <NativeSelect
            {...ajuda(id("ano_modelo"), { erro: erros.ano_modelo })}
            value={ano ?? ""}
            onChange={(e) => trocar({ ano_modelo: Number(e.target.value) || null })}
          >
            <NativeSelectOption value="">Escolha o ano</NativeSelectOption>
            <NativeSelectOption value={ANO_ZERO_KM}>Zero km</NativeSelectOption>
            {Array.from({ length: anoAtual + 2 - ANO_MAIS_ANTIGO }, (_, i) => anoAtual + 1 - i).map(
              (a) => (
                <NativeSelectOption key={a} value={a}>
                  {a}
                </NativeSelectOption>
              ),
            )}
          </NativeSelect>
        ) : (
          <CampoBusca
            {...ajuda(id("ano_modelo"), { erro: erros.ano_modelo })}
            valor={ano === null ? "" : formatarAno(ano)}
            vazio={modelo ? "Escolha o ano" : "Escolha antes o modelo"}
            busca="Buscar ano"
            disabled={!modelo}
            carregar={async () => paraOpcoes(await listarAnos(tipo, ...(await codigos())))}
            aoFalhar={() => setModo("falhou")}
            aoEscolher={escolherAno}
          />
        )}
      </Campo>
      <Campo
        id={id("valor_fipe_centavos")}
        rotulo="Valor FIPE"
        dica={dicaDoValor || undefined}
        erro={erros.valor_fipe_centavos}
      >
        <CampoDinheiro
          {...ajuda(id("valor_fipe_centavos"), {
            dica: dicaDoValor || undefined,
            erro: erros.valor_fipe_centavos,
          })}
          valor={dados.valor_fipe_centavos}
          aoMudar={(valor) => trocar({ valor_fipe_centavos: valor })}
        />
      </Campo>

      <Button
        type="button"
        variant="link"
        className="justify-self-start px-0 sm:col-span-2"
        onClick={() => setModo(manual ? "fipe" : "manual")}
      >
        {manual ? "Buscar na tabela FIPE" : "Não achou? Preencher à mão"}
      </Button>
    </Secao>
  );
}
