import { describe, expect, it } from "vitest";
import type { Retrato } from "@/lib/cotacao/retrato";
import { montarPropostaPublica } from "@/lib/proposta";
import { linkWhatsApp } from "@/lib/whatsapp";

const retrato: Retrato = {
  data: "2026-12-15",
  cotado_por: { id: "id-interno", nome: "Outra pessoa" },
  cliente: { nome: "Maria", celular: "11912345678", email: "maria@example.com" },
  veiculo: {
    tipo: "carro",
    marca: "Renault",
    modelo: "Clio",
    ano_modelo: 2006,
    placa: "ABC1D23",
    uf: "PR",
    valor_fipe_centavos: 1_500_000,
  },
  base: { id: "base-interna", nome: "Base interna" },
  regional: { id: "sul", nome: "Regional Sul" },
  tabela: { id: "tabela-interna", nome: "Tabela interna" },
  categoria: { id: "carro", nome: "Carro" },
  status: "ok",
  motivo: null,
  teto_centavos: null,
  cobre_desde: null,
  faixa: { de_centavos: 0, ate_centavos: 1_500_000 },
  participacao: { tipo: "fixa", bps: null, valor_centavos: 150_000 },
  cobra_rastreador: false,
  adesao_original_centavos: 24_999,
  adesao_final_centavos: 24_999,
  valida_ate: "2026-12-22",
  planos: [
    {
      id: "principal",
      nome: "Principal",
      descricao: "",
      escolhido: true,
      servicos: ["Colisão"],
      adicionais: [
        { adicional: "a", nome: "Vidros", preco_centavos: 6_000, marcado: true },
        { adicional: "b", nome: "Não contratado", preco_centavos: 5_000, marcado: false },
      ],
      mensalidade_original_centavos: 12_192,
      adicionais_centavos: 6_000,
      cupom_pct: null,
      mensalidade_final_centavos: 18_192,
      adesao_original_centavos: 24_999,
      adesao_final_centavos: 24_999,
    },
  ],
};
const cotacao = { numero: 5, criada_em: "2026-12-15T15:00:00Z", retrato };
const vendedor = { nome: "Ana", whatsapp: "11987654321" };

describe("proposta pública", () => {
  it("não leva contato do cliente nem dados internos", () => {
    const texto = JSON.stringify(montarPropostaPublica(cotacao, vendedor, "2026-12-15"));
    for (const interno of [
      "11912345678",
      "maria@example.com",
      "interna",
      "id-interno",
      "Outra pessoa",
      "Regional",
      "Não contratado",
    ]) {
      expect(texto).not.toContain(interno);
    }
  });

  it("vale até o fim do último dia (R25)", () => {
    const em = (hoje: string) => montarPropostaPublica(cotacao, vendedor, hoje);
    expect(em("2026-12-22")?.vencida).toBe(false);
    expect(em("2026-12-23")?.vencida).toBe(true);
    expect(decodeURIComponent(em("2026-12-23")?.whatsapp ?? "")).toContain("venceu");
    expect(decodeURIComponent(em("2026-12-22")?.whatsapp ?? "")).toContain("proposta nº 5");
  });

  it("sem WhatsApp no perfil, vai sem botão; sem preço, não há proposta", () => {
    const sem = montarPropostaPublica(cotacao, { nome: "Ana", whatsapp: null }, "2026-12-15");
    expect(sem?.whatsapp).toBeNull();
    const fora = { ...cotacao, retrato: { ...retrato, status: "fora_da_tabela" as const } };
    expect(montarPropostaPublica(fora, vendedor, "2026-12-15")).toBeNull();
  });
});

describe("link do WhatsApp", () => {
  it.each([
    ["11987654321", "5511987654321"],
    ["(11) 3265-4321", "551132654321"],
    ["55987654321", "5555987654321"],
    ["5511987654321", "5511987654321"],
    ["351912345678", "351912345678"],
  ])("%s vira %s", (numero, completo) =>
    expect(linkWhatsApp(numero, "Olá & até")).toBe(
      `https://wa.me/${completo}?text=Ol%C3%A1%20%26%20at%C3%A9`,
    ),
  );
});
