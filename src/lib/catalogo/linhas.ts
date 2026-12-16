import type { TipoVeiculo } from "@/lib/motor";

/** Linhas do banco, com os mesmos nomes de tabelas e colunas das migrations. */
export interface Linhas {
  regionais: { id: string; nome: string }[];
  regional_ufs: { uf: string; regional_id: string }[];
  bases: { id: string; nome: string; publico: string }[];
  base_regionais: { base_id: string; regional_id: string }[];
  categorias: { id: string; nome: string; tipo_veiculo: TipoVeiculo; desempate: number }[];
  servicos: { id: string; nome: string; tipo: string; descricao: string | null }[];
  adicionais: { id: string; nome: string; preco_centavos: number }[];
  adicional_conflitos: { adicional_a: string; adicional_b: string }[];
  planos: {
    id: string;
    nome: string;
    descricao: string;
    tipo_veiculo: TipoVeiculo;
    ordem: number;
  }[];
  plano_regionais: { plano_id: string; regional_id: string }[];
  plano_servicos: {
    plano_id: string;
    regional_id: string;
    servico_id: string;
    detalhe: string | null;
    posicao: number;
  }[];
  plano_adicionais: {
    plano_id: string;
    regional_id: string;
    adicional_id: string;
    preco_centavos: number;
    posicao: number;
  }[];
  listas_veiculos: { id: string }[];
  lista_marcas: {
    id: string;
    lista_id: string;
    categoria_id: string;
    marca: string;
    marca_normalizada: string;
    ano_minimo: number | null;
    familias: string[];
    versoes: string[];
  }[];
  tabelas_preco: {
    id: string;
    regional_id: string;
    nome: string;
    vigente_de: string;
    vigente_ate: string | null;
    adesao_padrao_centavos: number;
    lista_id: string;
  }[];
  faixas: {
    id: string;
    tabela_id: string;
    categoria_id: string;
    fipe_de_centavos: number;
    fipe_ate_centavos: number;
    adesao_centavos: number | null;
    participacao_tipo: "fixa" | "percentual";
    participacao_centavos: number | null;
    participacao_bps: number | null;
    cobra_rastreador: boolean;
  }[];
  faixa_mensalidades: { faixa_id: string; plano_id: string; mensalidade_centavos: number }[];
}

export type NomeTabela = keyof Linhas;
