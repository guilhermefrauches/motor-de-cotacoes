import type { PlanoNoRetrato, Retrato } from "./cotacao/retrato";
import { linkWhatsApp } from "./whatsapp";

/** Tudo o que o cliente vê, e nada além. */
export interface PropostaPublica {
  numero: number;
  criada_em: string;
  cliente: string;
  veiculo: Pick<
    Retrato["veiculo"],
    "marca" | "modelo" | "ano_modelo" | "placa" | "valor_fipe_centavos"
  >;
  planos: PlanoNoRetrato[];
  participacao: NonNullable<Retrato["participacao"]>;
  cobra_rastreador: boolean;
  valida_ate: string;
  vencida: boolean;
  vendedor: string;
  /** Null quando o vendedor não tem número no perfil. */
  whatsapp: string | null;
}

/**
 * Monta um objeto novo, campo a campo. Copiar o retrato e apagar o que é interno deixaria
 * passar qualquer campo criado no futuro. Null quando a cotação não tem preço.
 */
export function montarPropostaPublica(
  cotacao: { numero: number; criada_em: string; retrato: Retrato },
  vendedor: { nome: string; whatsapp: string | null },
  hoje: string,
): PropostaPublica | null {
  const { numero, criada_em, retrato: r } = cotacao;
  if (r.status !== "ok" || !r.participacao || !r.valida_ate) return null;

  const { marca, modelo, ano_modelo, placa, valor_fipe_centavos } = r.veiculo;
  const vencida = r.valida_ate < hoje; // R25: no último dia ainda vale.
  const mensagem = vencida
    ? `Olá! A proposta nº ${numero}, do ${marca} ${modelo}, venceu. Pode me mandar uma nova?`
    : `Olá! Quero falar sobre a proposta nº ${numero}, do ${marca} ${modelo}.`;

  return {
    numero,
    criada_em,
    cliente: r.cliente.nome,
    veiculo: { marca, modelo, ano_modelo, placa, valor_fipe_centavos },
    // Adicional que não foi contratado não aparece para o cliente.
    planos: r.planos.map((p) => ({ ...p, adicionais: p.adicionais.filter((a) => a.marcado) })),
    participacao: r.participacao,
    cobra_rastreador: r.cobra_rastreador,
    valida_ate: r.valida_ate,
    vencida,
    vendedor: vendedor.nome,
    whatsapp: vendedor.whatsapp && linkWhatsApp(vendedor.whatsapp, mensagem),
  };
}
