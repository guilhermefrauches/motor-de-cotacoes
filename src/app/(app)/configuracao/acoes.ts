"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import type { z } from "zod";
import {
  conferir,
  type DadosDaBase,
  type DadosDaRegional,
  type DadosDoAdicional,
  type DadosDoPlano,
  type DadosDoServico,
  type Erros,
  esquemaAdicional,
  esquemaBase,
  esquemaPlano,
  esquemaRegional,
  esquemaServico,
} from "@/lib/configuracao/regras";
import { type DadosDaTabela, esquemaTabela } from "@/lib/configuracao/tabela";
import { hojeEmSaoPaulo } from "@/lib/formato";
import { normalizar } from "@/lib/motor/normalizar";
import { exigirAdmin } from "@/lib/sessao";
import { clienteDoUsuario } from "@/lib/supabase/servidor";

/**
 * Tudo aqui confere o admin antes de qualquer coisa, porque uma ação pode ser chamada sem passar
 * pela tela. As gravações usam a sessão da pessoa, então o RLS confere de novo no banco.
 */

export interface RespostaDaConfiguracao {
  erro: string;
  campos?: Erros;
}

const CONFIRA = "Confira os campos destacados.";
const TENTE_DE_NOVO = "Não foi possível salvar agora. Nada foi alterado, tente de novo.";
const MENSAGENS: Record<string, string> = {
  "42501": "Só o administrador altera a configuração.",
  P0002: "Este cadastro foi excluído por outra pessoa. Volte para a lista.",
  P0409:
    "Outra pessoa salvou esta tabela depois que você abriu. Recarregue para ver como ficou e refaça a sua mudança.",
  "23514": "Plano com preço nas tabelas não muda de tipo de veículo.",
  "23P01": "Há faixas que se sobrepõem. Confira os valores de início e fim.",
  "23503": "Algo escolhido aqui foi excluído por outra pessoa. Recarregue a página.",
};

/** Endereço de cada cadastro e a tabela dele no banco. */
const TABELAS = {
  regionais: "regionais",
  bases: "bases",
  servicos: "servicos",
  adicionais: "adicionais",
  planos: "planos",
  tabelas: "tabelas_preco",
} as const;
export type Cadastro = keyof typeof TABELAS;
type Falha = { code?: string; message: string } | null;

/** Confere, grava e volta para a lista. `gravar` recebe o id definitivo, novo ou não. */
async function salvar<T extends { nome: string }>(
  cadastro: Cadastro,
  id: string | null,
  esquema: z.ZodType<T>,
  recebido: unknown,
  gravar: (
    supabase: Awaited<ReturnType<typeof clienteDoUsuario>>,
    linha: T & { id: string; nova: boolean },
  ) => PromiseLike<{ error: Falha }>,
): Promise<RespostaDaConfiguracao> {
  await exigirAdmin();
  const { dados, erros } = conferir(esquema, recebido);
  if (!dados) return { erro: CONFIRA, campos: erros };

  const supabase = await clienteDoUsuario();
  const { data: existentes, error: falhaAoLer } = await supabase
    .from(TABELAS[cadastro])
    .select("id, nome");
  if (falhaAoLer) return { erro: TENTE_DE_NOVO };
  const igual = normalizar(dados.nome);
  if (existentes.some((e) => e.id !== id && normalizar(e.nome) === igual)) {
    return { erro: CONFIRA, campos: { nome: "Já existe um cadastro com esse nome" } };
  }

  const { error } = await gravar(supabase, {
    ...dados,
    id: id ?? criarId(dados.nome),
    nova: id === null,
  });
  if (error) {
    console.error(`Falha ao salvar em ${cadastro}:`, error.code, error.message);
    if (cadastro === "tabelas" && error.code === "23505") {
      return {
        erro: CONFIRA,
        campos: { vigente_de: "Esta regional já tem uma tabela que começa nesse dia" },
      };
    }
    return { erro: MENSAGENS[error.code ?? ""] ?? TENTE_DE_NOVO };
  }
  concluir(cadastro, "salvo");
}

/** Legível no banco e sem repetir: "centro-oeste-3fa9c1". */
function criarId(nome: string): string {
  const legivel = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 40);
  return `${legivel || "item"}-${randomBytes(3).toString("hex")}`;
}

function concluir(cadastro: string, feito: "salvo" | "excluido"): never {
  // Nenhuma tela guardada no navegador pode continuar com a configuração antiga.
  revalidatePath("/", "layout");
  redirect(`/configuracao/${cadastro}?feito=${feito}`, RedirectType.replace);
}

export async function salvarRegional(id: string | null, dados: DadosDaRegional) {
  return salvar("regionais", id, esquemaRegional, dados, (supabase, p) =>
    supabase.rpc("salvar_regional", { p }),
  );
}

export async function salvarBase(id: string | null, dados: DadosDaBase) {
  return salvar("bases", id, esquemaBase, dados, (supabase, p) =>
    supabase.rpc("salvar_base", { p }),
  );
}

export async function salvarServico(id: string | null, dados: DadosDoServico) {
  return salvar("servicos", id, esquemaServico, dados, async (supabase, { nova, ...linha }) => {
    if (nova) return supabase.from("servicos").insert(linha);
    const { data, error } = await supabase
      .from("servicos")
      .update(linha)
      .eq("id", linha.id)
      .select("id");
    return { error: error ?? (data.length === 0 ? { code: "P0002", message: "não existe" } : null) };
  });
}

export async function salvarAdicional(id: string | null, dados: DadosDoAdicional) {
  return salvar("adicionais", id, esquemaAdicional, dados, (supabase, p) =>
    supabase.rpc("salvar_adicional", {
      p: { ...p, conflita_com: p.conflita_com.filter((outro) => outro !== p.id) },
    }),
  );
}

export async function salvarPlano(id: string | null, dados: DadosDoPlano) {
  return salvar("planos", id, esquemaPlano, dados, (supabase, p) =>
    supabase.rpc("salvar_plano", { p }),
  );
}

export async function salvarTabela(id: string | null, dados: DadosDaTabela) {
  return salvar("tabelas", id, esquemaTabela, dados, (supabase, p) =>
    supabase.rpc("salvar_tabela_preco", { p }),
  );
}

/**
 * As chaves estrangeiras do banco impedem apagar o que está em uso. Tabela de preços que já
 * começou a valer fica no histórico: encerra-se pela data final.
 */
export async function excluirCadastro(
  cadastro: Cadastro,
  id: string,
): Promise<RespostaDaConfiguracao> {
  await exigirAdmin();
  if (!Object.hasOwn(TABELAS, cadastro)) return { erro: "Este cadastro não pode ser excluído." };

  const supabase = await clienteDoUsuario();
  let exclusao = supabase.from(TABELAS[cadastro]).delete().eq("id", String(id));
  if (cadastro === "tabelas") exclusao = exclusao.gt("vigente_de", hojeEmSaoPaulo());
  const { data, error } = await exclusao.select("id");
  if (!error && data.length === 0) {
    return { erro: "Não foi excluído: já não existe, ou é uma tabela que já começou a valer." };
  }
  if (error) {
    console.error(`Falha ao excluir de ${cadastro}:`, error.code, error.message);
    return {
      erro:
        error.code === "23503"
          ? "Está em uso e não pode ser excluído. Tire dos lugares que usam antes."
          : "Não foi possível excluir agora. Tente de novo.",
    };
  }
  concluir(cadastro, "excluido");
}
