import { z } from "zod";
import { limparCelular, limparPlaca } from "./formato";

/** O que o formulário envia. Tudo é conferido no servidor, com mensagens para a tela. */
export interface DadosDaNegociacao {
  cliente_nome: string;
  cliente_celular: string;
  cliente_email: string;
  tipo: string;
  marca: string;
  modelo: string;
  ano_modelo: number | null;
  valor_fipe_centavos: number | null;
  uf: string;
  placa: string;
  /** Só o admin escolhe, e só ao criar. */
  base_id: string;
}

export type CampoDaNegociacao = keyof DadosDaNegociacao;
export type ErrosDaNegociacao = Partial<Record<CampoDaNegociacao, string>>;

const VALOR_MAXIMO = 10_000_000_000; // R$ 100 milhões: acima disso é erro de digitação.

const texto = (falta: string, maximo = 160) =>
  z
    .string(falta)
    .trim()
    .min(1, falta)
    .max(maximo, `Use no máximo ${maximo} letras`);

const vazioViraNulo = (valor: string) => valor || null;

const esquema = z.object({
  cliente_nome: texto("Escreva o nome do cliente", 120),
  cliente_celular: z
    .string("Escreva o celular com DDD")
    .transform(limparCelular)
    .refine((d) => /^[1-9][1-9]\d{8,9}$/.test(d), "Escreva o celular com DDD"),
  cliente_email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, "Confira o e-mail")
    .transform(vazioViraNulo),
  tipo: z.enum(["carro", "moto", "caminhao"], "Escolha o tipo do veículo"),
  marca: texto("Escolha a marca"),
  modelo: texto("Escolha o modelo"),
  ano_modelo: z.number("Escolha o ano").int("Escolha o ano").min(1900, "Confira o ano").max(32000),
  valor_fipe_centavos: z
    .number("Informe o valor FIPE")
    .int("Confira o valor")
    .min(1, "Informe o valor FIPE")
    .max(VALOR_MAXIMO, "Confira o valor"),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2})?$/, "Escolha o estado")
    .transform(vazioViraNulo),
  placa: z
    .string()
    .transform(limparPlaca)
    .refine(
      (p) => p === "" || /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p),
      "Confira a placa: são 3 letras e 4 números, ou o formato Mercosul",
    )
    .transform(vazioViraNulo),
});

export type LinhaDaNegociacao = z.output<typeof esquema>;

export function conferirNegociacao(
  dados: unknown,
): { linha: LinhaDaNegociacao; erros?: never } | { erros: ErrosDaNegociacao; linha?: never } {
  const conferido = esquema.safeParse(dados);
  if (conferido.success) return { linha: conferido.data };

  const erros: ErrosDaNegociacao = {};
  for (const { path, message } of conferido.error.issues) {
    const campo = path[0] as CampoDaNegociacao | undefined;
    if (campo) erros[campo] ??= message;
  }
  return { erros };
}
