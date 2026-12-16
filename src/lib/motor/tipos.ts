/**
 * Tipos do motor de cotação.
 * Todo valor em dinheiro é inteiro, em centavos. Datas são "AAAA-MM-DD".
 */

// ---------------------------------------------------------------------------
// Catálogo (espelho do dados.json)
// ---------------------------------------------------------------------------

export interface Regional {
  id: string;
  nome: string;
  ufs: string[];
}

export interface Base {
  id: string;
  nome: string;
  publico: string;
  regionais: string[];
}

export interface Categoria {
  id: string;
  nome: string;
  tipo_veiculo: string;
  desempate: number;
}

export interface Servico {
  id: string;
  nome: string;
  tipo: string;
  descricao?: string | null;
}

export interface Adicional {
  id: string;
  nome: string;
  preco_centavos: number;
  conflita_com: string[];
}

export interface ComposicaoServico {
  servico: string;
  detalhe?: string | null;
}

export interface ComposicaoAdicional {
  adicional: string;
  preco_centavos: number;
}

export interface Composicao {
  servicos: ComposicaoServico[];
  adicionais: ComposicaoAdicional[];
}

export interface Plano {
  id: string;
  nome: string;
  descricao: string;
  tipo_veiculo: string;
  ordem: number;
  regionais: string[];
  /** Chave: id da regional. */
  composicao: Partial<Record<string, Composicao>>;
}

export type ParticipacaoFaixa =
  | { tipo: "fixa"; centavos: number }
  | { tipo: "percentual"; bps: number };

export interface Faixa {
  categoria: string;
  fipe_de_centavos: number;
  fipe_ate_centavos: number;
  adesao_centavos: number | null;
  participacao: ParticipacaoFaixa;
  cobra_rastreador: boolean;
  /** Chave: id do plano. */
  mensalidades: Partial<Record<string, number>>;
}

export interface TabelaDePreco {
  id: string;
  regional: string;
  nome: string;
  vigente_de: string;
  vigente_ate: string | null;
  adesao_padrao_centavos: number;
  lista_de_veiculos: string;
  teto_centavos: Partial<Record<string, number>>;
  faixas: Faixa[];
}

export interface MarcaDaLista {
  marca: string;
  ano_minimo: number | null;
  familias: string[];
  versoes: string[];
}

/** Chave: id da categoria. */
export type ListaDeVeiculos = Partial<Record<string, MarcaDaLista[]>>;

export interface Catalogo {
  regionais: Regional[];
  bases: Base[];
  categorias: Categoria[];
  servicos: Servico[];
  adicionais: Adicional[];
  planos: Plano[];
  tabelas: TabelaDePreco[];
  listas_de_veiculos: Partial<Record<string, ListaDeVeiculos>>;
}

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------

export type TipoVeiculo = "carro" | "moto" | "caminhao";

export interface Entrada {
  data: string;
  base: string;
  uf?: string | null;
  tipo: TipoVeiculo;
  marca: string;
  modelo: string;
  ano_modelo?: number | null;
  valor_fipe_centavos: number;
  /** Plano escolhido pelo cliente. */
  plano?: string | null;
  /** Adicionais marcados, por plano. */
  adicionais?: Partial<Record<string, string[]>> | null;
  /** Adesão combinada em centavos, por plano. */
  adesoes?: Partial<Record<string, number | null>> | null;
  cupom_pct?: number | null;
}

// ---------------------------------------------------------------------------
// Resultado (mesmo formato do "esperado" dos casos de conferência)
// ---------------------------------------------------------------------------

export type CodigoErro =
  | "entrada_invalida"
  | "base_inexistente"
  | "uf_sem_regional"
  | "uf_obrigatoria"
  | "regional_fora_da_base"
  | "sem_tabela_vigente"
  | "sem_plano_na_faixa"
  | "plano_indisponivel"
  | "adicionais_conflitantes";

export type MotivoForaDaTabela =
  | "nao_coberto"
  | "ano_nao_coberto"
  | "sem_faixa"
  | "acima_do_teto";

export interface ResultadoErro {
  status: "erro";
  codigo: CodigoErro;
}

export interface ResultadoForaDaTabela {
  status: "fora_da_tabela";
  regional: string;
  tabela: string;
  categoria: string | null;
  motivo: MotivoForaDaTabela;
  /** Só em `acima_do_teto`. */
  teto_centavos: number | null;
  /** Só em `ano_nao_coberto`. */
  cobre_desde: number | null;
}

export interface ParticipacaoCotada {
  tipo: "fixa" | "percentual";
  bps: number | null;
  valor_centavos: number;
}

export interface PlanoCotado {
  plano: string;
  selecionado: boolean;
  qtd_servicos: number;
  adicionais_marcados: string[];
  mensalidade_original_centavos: number;
  adicionais_centavos: number;
  mensalidade_final_centavos: number;
  adesao_original_centavos: number;
  adesao_final_centavos: number;
}

export interface AdicionalOferecido {
  adicional: string;
  nome: string;
  preco_centavos: number;
  marcado: boolean;
}

/** Plano com os textos que a tela e o retrato da cotação (R26) precisam. */
export interface PlanoCotadoDetalhado extends PlanoCotado {
  nome: string;
  descricao: string;
  servicos: string[];
  adicionais: AdicionalOferecido[];
}

export interface ResultadoOk<P extends PlanoCotado = PlanoCotado> {
  status: "ok";
  regional: string;
  tabela: string;
  categoria: string;
  faixa: [number, number];
  participacao: ParticipacaoCotada;
  cobra_rastreador: boolean;
  adesao_final_centavos: number;
  planos: P[];
  valida_ate: string;
}

export type Resultado<P extends PlanoCotado = PlanoCotado> =
  | ResultadoErro
  | ResultadoForaDaTabela
  | ResultadoOk<P>;

export type ResultadoDetalhado = Resultado<PlanoCotadoDetalhado>;

export interface Opcoes {
  /** Inclui nome do plano, textos dos serviços e adicionais oferecidos. */
  detalhado?: boolean;
}
