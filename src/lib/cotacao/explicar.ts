import { formatarDinheiro } from "@/lib/formato";
import {
  MENSAGENS_ERRO,
  MENSAGENS_FORA_DA_TABELA,
  type Categoria,
  type ResultadoErro,
  type ResultadoForaDaTabela,
} from "@/lib/motor";

export interface Explicacao {
  titulo: string;
  texto: string;
  /** Corrigir o cadastro pode resolver. */
  corrigir: boolean;
}

/** Por que não há preço e o que fazer, sem código técnico. */
export function explicar(
  r: ResultadoErro | ResultadoForaDaTabela,
  { valorFipe, categorias }: { valorFipe: number; categorias: Pick<Categoria, "id" | "nome">[] },
): Explicacao {
  if (r.status === "erro") {
    switch (r.codigo) {
      case "uf_obrigatoria":
        return {
          titulo: "Escolha o estado de circulação",
          texto: "O preço muda conforme a região onde o veículo circula.",
          corrigir: true,
        };
      case "regional_fora_da_base":
        return {
          titulo: "Sua base não atende esse estado",
          texto: "Confira o estado de circulação. Se estiver certo, fale com o administrador.",
          corrigir: true,
        };
      case "entrada_invalida":
      case "uf_sem_regional":
        return {
          titulo: MENSAGENS_ERRO[r.codigo],
          texto: "Corrija o cadastro para ver os preços.",
          corrigir: true,
        };
      default:
        return {
          titulo: MENSAGENS_ERRO[r.codigo],
          texto: "Fale com o administrador para ajustar a configuração.",
          corrigir: false,
        };
    }
  }

  const categoria = categorias.find((c) => c.id === r.categoria)?.nome.toLowerCase();
  switch (r.motivo) {
    case "acima_do_teto":
      return {
        titulo: "Valor acima do que a tabela cobre",
        texto: `Esse veículo vale ${formatarDinheiro(valorFipe)} e a tabela cobre até ${formatarDinheiro(r.teto_centavos ?? 0)}.`,
        corrigir: false,
      };
    case "ano_nao_coberto":
      return {
        titulo: MENSAGENS_FORA_DA_TABELA.ano_nao_coberto,
        texto: `Para essa marca, cobrimos a partir de ${r.cobre_desde}.`,
        corrigir: false,
      };
    case "sem_faixa":
      return {
        titulo: `Ainda não temos preço para ${categoria ?? "esse veículo"}`,
        texto: "Registre o pedido para o administrador saber que houve procura.",
        corrigir: false,
      };
    case "nao_coberto":
      return {
        titulo: MENSAGENS_FORA_DA_TABELA.nao_coberto,
        texto: "Se a marca ou o modelo foi escrito à mão, confira se está igual à tabela FIPE.",
        corrigir: true,
      };
  }
}
