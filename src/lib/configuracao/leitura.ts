import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TipoVeiculo } from "@/lib/motor";
import { clienteDoUsuario } from "@/lib/supabase/servidor";
import type { DadosDoPlano } from "./regras";
import type { DadosDaTabela, FaixaEditada } from "./tabela";

/** Leituras para as telas da Configuração, com a sessão do admin (sob RLS). */

type Resultado<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

async function exigirDados<T>(consulta: Resultado<T>): Promise<T> {
  const { data, error } = await consulta;
  if (error) throw new Error(`Falha ao ler a configuração: ${error.message}`);
  return data as T;
}

async function contar(
  supabase: SupabaseClient,
  tabela: string,
  coluna: string,
  id: string,
): Promise<number> {
  const { count, error } = await supabase
    .from(tabela)
    .select(coluna, { count: "exact", head: true })
    .eq(coluna, id);
  if (error) throw new Error(`Falha ao ler ${tabela}: ${error.message}`);
  return count ?? 0;
}

/** "2 bases e 1 plano", ou null quando nada usa. */
function descreverUso(usos: [quantidade: number, um: string, varios: string][]): string | null {
  const partes = usos.filter(([n]) => n > 0).map(([n, um, varios]) => `${n} ${n === 1 ? um : varios}`);
  return partes.length > 0 ? new Intl.ListFormat("pt-BR").format(partes) : null;
}

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export async function listarRegionais(): Promise<Regional[]> {
  const supabase = await clienteDoUsuario();
  const linhas = await exigirDados<{ id: string; nome: string; regional_ufs: { uf: string }[] }[]>(
    supabase.from("regionais").select("id, nome, regional_ufs(uf)").order("nome"),
  );
  return linhas.map(({ regional_ufs, ...r }) => ({
    ...r,
    ufs: regional_ufs.map((l) => l.uf).sort(),
  }));
}

export async function usoDaRegional(id: string): Promise<string | null> {
  const supabase = await clienteDoUsuario();
  const [bases, planos, tabelas] = await Promise.all([
    contar(supabase, "base_regionais", "regional_id", id),
    contar(supabase, "plano_regionais", "regional_id", id),
    contar(supabase, "tabelas_preco", "regional_id", id),
  ]);
  return descreverUso([
    [bases, "base", "bases"],
    [planos, "plano", "planos"],
    [tabelas, "tabela de preço", "tabelas de preço"],
  ]);
}

export interface Base {
  id: string;
  nome: string;
  publico: "interno" | "externo";
  regionais: string[];
}

export async function listarBases(): Promise<Base[]> {
  const supabase = await clienteDoUsuario();
  const linhas = await exigirDados<
    (Omit<Base, "regionais"> & { base_regionais: { regional_id: string }[] })[]
  >(supabase.from("bases").select("id, nome, publico, base_regionais(regional_id)").order("nome"));
  return linhas.map(({ base_regionais, ...b }) => ({
    ...b,
    regionais: base_regionais.map((l) => l.regional_id),
  }));
}

export async function usoDaBase(id: string): Promise<string | null> {
  const supabase = await clienteDoUsuario();
  const [usuarios, negociacoes] = await Promise.all([
    contar(supabase, "perfis", "base_id", id),
    contar(supabase, "negociacoes", "base_id", id),
  ]);
  return descreverUso([
    [usuarios, "usuário", "usuários"],
    [negociacoes, "negociação", "negociações"],
  ]);
}

export interface Servico {
  id: string;
  nome: string;
  tipo: "assistencia" | "beneficio";
  descricao: string | null;
  /** Nomes dos planos que incluem. */
  planos: string[];
}

export async function listarServicos(): Promise<Servico[]> {
  const supabase = await clienteDoUsuario();
  const linhas = await exigirDados<
    (Omit<Servico, "planos"> & { plano_servicos: { plano: { nome: string } }[] })[]
  >(
    supabase
      .from("servicos")
      .select("id, nome, tipo, descricao, plano_servicos(plano:planos(nome))")
      .order("nome")
      .overrideTypes<
        (Omit<Servico, "planos"> & { plano_servicos: { plano: { nome: string } }[] })[],
        { merge: false }
      >(),
  );
  return linhas.map(({ plano_servicos, ...s }) => ({
    ...s,
    planos: [...new Set(plano_servicos.map((l) => l.plano.nome))].sort(),
  }));
}

export interface TabelaNaLista {
  id: string;
  nome: string;
  regional_id: string;
  regional: { nome: string };
  vigente_de: string;
  vigente_ate: string | null;
  lista_id: string;
}

export async function listarTabelas(): Promise<TabelaNaLista[]> {
  const supabase = await clienteDoUsuario();
  const linhas = await exigirDados(
    supabase
      .from("tabelas_preco")
      .select("id, nome, regional_id, regional:regionais(nome), vigente_de, vigente_ate, lista_id")
      .order("vigente_de", { ascending: false })
      .overrideTypes<TabelaNaLista[], { merge: false }>(),
  );
  return linhas.sort((a, b) => a.regional.nome.localeCompare(b.regional.nome, "pt-BR"));
}

/** Tabela e faixas em uma consulta só, para a `versao` ser a das faixas que a tela mostra. */
export async function lerTabela(id: string): Promise<DadosDaTabela | null> {
  const supabase = await clienteDoUsuario();
  type Linha = Omit<DadosDaTabela, "vigente_ate" | "faixas"> & {
    vigente_ate: string | null;
    faixas: (Omit<FaixaEditada, "mensalidades"> & {
      faixa_mensalidades: { plano_id: string; mensalidade_centavos: number }[];
    })[];
  };
  const linha = await exigirDados<Linha | null>(
    supabase
      .from("tabelas_preco")
      .select(
        `versao, regional_id, lista_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos,
         faixas(categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
           participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador,
           faixa_mensalidades(plano_id, mensalidade_centavos))`,
      )
      .eq("id", id)
      .order("fipe_de_centavos", { referencedTable: "faixas" })
      .maybeSingle<Linha>(),
  );
  if (!linha) return null;
  return {
    ...linha,
    vigente_ate: linha.vigente_ate ?? "",
    faixas: linha.faixas.map(({ faixa_mensalidades, ...f }) => ({
      ...f,
      mensalidades: Object.fromEntries(
        faixa_mensalidades.map((m) => [m.plano_id, m.mensalidade_centavos]),
      ),
    })),
  };
}

export interface OpcoesDaTabela {
  regionais: { id: string; nome: string }[];
  categorias: { id: string; nome: string; tipo_veiculo: TipoVeiculo }[];
  planos: { id: string; nome: string; tipo_veiculo: TipoVeiculo; regionais: string[] }[];
}

export async function lerOpcoesDaTabela(): Promise<OpcoesDaTabela> {
  const supabase = await clienteDoUsuario();
  type Plano = Omit<OpcoesDaTabela["planos"][number], "regionais"> & {
    plano_regionais: { regional_id: string }[];
  };
  const [regionais, categorias, planos] = await Promise.all([
    exigirDados<OpcoesDaTabela["regionais"]>(
      supabase.from("regionais").select("id, nome").order("nome"),
    ),
    exigirDados<OpcoesDaTabela["categorias"]>(
      // O desempate da R8 põe as categorias comuns por último; aqui elas vêm primeiro.
      supabase
        .from("categorias")
        .select("id, nome, tipo_veiculo")
        .order("desempate", { ascending: false })
        .order("nome"),
    ),
    exigirDados<Plano[]>(
      supabase
        .from("planos")
        .select("id, nome, tipo_veiculo, plano_regionais(regional_id)")
        .order("ordem"),
    ),
  ]);
  return {
    regionais,
    categorias,
    planos: planos.map(({ plano_regionais, ...p }) => ({
      ...p,
      regionais: plano_regionais.map((l) => l.regional_id),
    })),
  };
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
  /** Onde é oferecido, com o preço que a cotação cobra ali. */
  ofertas: { plano: string; regional: string; preco_centavos: number }[];
}

export async function listarAdicionais(): Promise<Adicional[]> {
  const supabase = await clienteDoUsuario();
  type Linha = Pick<Adicional, "id" | "nome" | "preco_centavos"> & {
    plano_adicionais: {
      preco_centavos: number;
      plano: { nome: string };
      regional: { nome: string };
    }[];
  };
  const [linhas, conflitos] = await Promise.all([
    exigirDados(
      supabase
        .from("adicionais")
        .select(
          `id, nome, preco_centavos,
           plano_adicionais(preco_centavos, plano:planos(nome), regional:regionais(nome))`,
        )
        .order("nome")
        .overrideTypes<Linha[], { merge: false }>(),
    ),
    exigirDados<{ adicional_a: string; adicional_b: string }[]>(
      supabase.from("adicional_conflitos").select("adicional_a, adicional_b"),
    ),
  ]);
  return linhas.map(({ plano_adicionais, ...a }) => ({
    ...a,
    conflita_com: conflitos.flatMap((c) =>
      c.adicional_a === a.id ? [c.adicional_b] : c.adicional_b === a.id ? [c.adicional_a] : [],
    ),
    ofertas: plano_adicionais.map((o) => ({
      plano: o.plano.nome,
      regional: o.regional.nome,
      preco_centavos: o.preco_centavos,
    })),
  }));
}

export interface PlanoNaLista {
  id: string;
  nome: string;
  tipo_veiculo: TipoVeiculo;
  ordem: number;
  regionais: string[];
  /** Em quantas faixas de preço aparece. Sem nenhuma, não sai na cotação (R12). */
  faixas: number;
}

export async function listarPlanos(): Promise<PlanoNaLista[]> {
  const supabase = await clienteDoUsuario();
  type Linha = Omit<PlanoNaLista, "regionais" | "faixas"> & {
    plano_regionais: { regional_id: string }[];
    faixa_mensalidades: { count: number }[];
  };
  const linhas = await exigirDados(
    supabase
      .from("planos")
      .select(
        "id, nome, tipo_veiculo, ordem, plano_regionais(regional_id), faixa_mensalidades(count)",
      )
      .order("ordem")
      .order("id")
      .overrideTypes<Linha[], { merge: false }>(),
  );
  return linhas.map(({ plano_regionais, faixa_mensalidades, ...p }) => ({
    ...p,
    regionais: plano_regionais.map((l) => l.regional_id),
    faixas: faixa_mensalidades[0]?.count ?? 0,
  }));
}

export async function lerPlano(id: string): Promise<DadosDoPlano | null> {
  const supabase = await clienteDoUsuario();
  type Linha = Omit<DadosDoPlano, "regionais"> & {
    plano_regionais: { regional_id: string }[];
    plano_servicos: { regional_id: string; servico_id: string; detalhe: string | null }[];
    plano_adicionais: { regional_id: string; adicional_id: string; preco_centavos: number }[];
  };
  const linha = await exigirDados<Linha | null>(
    supabase
      .from("planos")
      .select(
        `nome, descricao, tipo_veiculo, ordem, plano_regionais(regional_id),
         plano_servicos(regional_id, servico_id, detalhe),
         plano_adicionais(regional_id, adicional_id, preco_centavos)`,
      )
      .eq("id", id)
      .order("posicao", { referencedTable: "plano_servicos" })
      .order("posicao", { referencedTable: "plano_adicionais" })
      .maybeSingle<Linha>(),
  );
  if (!linha) return null;
  const { plano_regionais, plano_servicos, plano_adicionais, ...plano } = linha;
  return {
    ...plano,
    regionais: plano_regionais.map(({ regional_id }) => ({
      regional_id,
      servicos: plano_servicos
        .filter((s) => s.regional_id === regional_id)
        .map((s) => ({ servico_id: s.servico_id, detalhe: s.detalhe ?? "" })),
      adicionais: plano_adicionais
        .filter((a) => a.regional_id === regional_id)
        .map((a) => ({ adicional_id: a.adicional_id, preco_centavos: a.preco_centavos })),
    })),
  };
}
