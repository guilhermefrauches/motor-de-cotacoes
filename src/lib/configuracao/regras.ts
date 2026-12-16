import { z } from "zod";

/** O que cada formulário da Configuração envia, conferido no servidor com mensagens para a tela. */

/** No endereço, no lugar do id, abre o formulário vazio. */
export const NOVO = "novo";

export const UFS = [
  ...["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA"],
  ...["PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"],
];

export const PUBLICOS = { interno: "Interno", externo: "Externo" };
export const TIPOS_DE_SERVICO = { assistencia: "Assistência", beneficio: "Benefício" };

/** Chave: nome do campo, ou o caminho dele em listas ("regionais.0.servicos"). */
export type Erros = Record<string, string>;

const nome = z
  .string("Escreva o nome")
  .trim()
  .min(1, "Escreva o nome")
  .max(120, "Use no máximo 120 letras");
const ids = z.array(z.string().min(1).max(200)).transform((lista) => [...new Set(lista)]);

export const esquemaRegional = z.object({
  nome,
  ufs: z.array(z.enum(UFS, "Estado inválido")).transform((lista) => [...new Set(lista)]),
});
export type DadosDaRegional = z.input<typeof esquemaRegional>;

export const esquemaBase = z.object({
  nome,
  publico: z.enum(["interno", "externo"], "Escolha o público"),
  regionais: ids.refine((lista) => lista.length > 0, "Escolha ao menos uma regional"),
});
export type DadosDaBase = z.input<typeof esquemaBase>;

export const esquemaServico = z.object({
  nome,
  tipo: z.enum(["assistencia", "beneficio"], "Escolha o tipo"),
  descricao: z
    .string()
    .trim()
    .max(500, "Use no máximo 500 letras")
    .transform((v) => v || null),
});
export type DadosDoServico = z.input<typeof esquemaServico>;

export function conferir<T>(
  esquema: z.ZodType<T>,
  dados: unknown,
): { dados: T; erros?: never } | { erros: Erros; dados?: never } {
  const conferido = esquema.safeParse(dados);
  if (conferido.success) return { dados: conferido.data };
  const erros: Erros = {};
  for (const { path, message } of conferido.error.issues) erros[path.join(".")] ??= message;
  return { erros };
}
