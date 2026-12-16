import { z } from "zod";
import { limparCelular } from "@/lib/formato";
import type { TipoVeiculo } from "@/lib/motor";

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

const preco = z
  .number("Informe o preço")
  .int("Informe o preço")
  .min(0, "Informe o preço")
  .max(100_000_000, "Preço alto demais");

export const esquemaAdicional = z.object({
  nome,
  preco_centavos: preco,
  conflita_com: ids,
  aplicar_nos_planos: z.boolean(),
});
export interface DadosDoAdicional {
  nome: string;
  preco_centavos: number | null;
  conflita_com: string[];
  /** A cotação cobra o preço da composição do plano (R19), não o do cadastro. */
  aplicar_nos_planos: boolean;
}

export interface ComposicaoEditada {
  regional_id: string;
  /** Na ordem em que aparecem na cotação (R18). */
  servicos: { servico_id: string; detalhe: string }[];
  adicionais: { adicional_id: string; preco_centavos: number | null }[];
}
export interface DadosDoPlano {
  nome: string;
  descricao: string;
  tipo_veiculo: TipoVeiculo;
  ordem: number | null;
  /** Só as regionais que o plano atende. */
  regionais: ComposicaoEditada[];
}

const semRepetir = <T>(lista: T[], id: (item: T) => string) =>
  new Set(lista.map(id)).size === lista.length;

export const esquemaPlano = z.object({
  nome,
  descricao: z.string().trim().max(200, "Use no máximo 200 letras"),
  tipo_veiculo: z.enum(["carro", "moto", "caminhao"], "Escolha o tipo"),
  ordem: z
    .number("Informe um número")
    .int("Informe um número inteiro")
    .min(0, "Informe um número a partir de zero")
    .max(9999, "Use no máximo 9999"),
  regionais: z
    .array(
      z.object({
        regional_id: z.string().min(1),
        servicos: z
          .array(
            z.object({
              servico_id: z.string().min(1),
              detalhe: z
                .string()
                .trim()
                .max(200, "Use no máximo 200 letras")
                .transform((v) => v || null),
            }),
          )
          .refine((l) => semRepetir(l, (s) => s.servico_id), "Há um serviço repetido"),
        adicionais: z
          .array(z.object({ adicional_id: z.string().min(1), preco_centavos: preco }))
          .refine((l) => semRepetir(l, (a) => a.adicional_id), "Há um adicional repetido"),
      }),
    )
    .refine((l) => semRepetir(l, (r) => r.regional_id), "Há uma regional repetida"),
});

export const PAPEIS = { vendedor: "Vendedor", admin: "Administrador" };

const camposDoUsuario = z.object({
  nome,
  papel: z.enum(["admin", "vendedor"], "Escolha o perfil"),
  base_id: z
    .string()
    .max(200)
    .transform((v) => v || null),
  whatsapp: z
    .string()
    .transform(limparCelular)
    .refine((d) => d === "" || /^[1-9][1-9]\d{8,9}$/.test(d), "Escreva o número com DDD")
    .transform((v) => v || null),
});
// O vendedor cota sempre pela base do perfil.
const vendedorTemBase = (u: { papel: string; base_id: string | null }) =>
  u.papel === "admin" || u.base_id !== null;
const FALTA_BASE = { path: ["base_id"], error: "Todo vendedor precisa de uma base" };

export const esquemaUsuario = camposDoUsuario
  .extend({ ativo: z.boolean() })
  .refine(vendedorTemBase, FALTA_BASE);
export const esquemaUsuarioNovo = camposDoUsuario
  .extend({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(200, "Use no máximo 200 letras")
      .pipe(z.email("Escreva um e-mail válido")),
  })
  .refine(vendedorTemBase, FALTA_BASE);
export type DadosDoUsuario = z.input<typeof esquemaUsuario>;
export type DadosDoUsuarioNovo = z.input<typeof esquemaUsuarioNovo>;
