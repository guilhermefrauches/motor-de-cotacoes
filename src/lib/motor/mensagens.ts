import type { CodigoErro, MotivoForaDaTabela } from "./tipos";

/** Textos para a tela. O motor devolve só os códigos. */
export const MENSAGENS_ERRO: Record<CodigoErro, string> = {
  entrada_invalida: "Confira os dados da cotação",
  base_inexistente: "Base não encontrada",
  uf_sem_regional: "Nenhuma regional atende esse estado",
  uf_obrigatoria: "Escolha o estado de circulação",
  regional_fora_da_base: "A sua base não atende a regional desse estado",
  sem_tabela_vigente: "Não há tabela de preços vigente nessa data",
  sem_plano_na_faixa: "Nenhum plano disponível para esse valor de veículo",
  plano_indisponivel: "O plano escolhido não está disponível para esse veículo",
  adicionais_conflitantes: "Há adicionais que não podem ser contratados juntos",
};

export const MENSAGENS_FORA_DA_TABELA: Record<MotivoForaDaTabela, string> = {
  nao_coberto: "Sem plano disponível para esse veículo",
  ano_nao_coberto: "O ano desse veículo não é coberto",
  sem_faixa: "Ainda não há preço para essa categoria de veículo",
  acima_do_teto: "O valor do veículo está acima do teto da tabela",
};
