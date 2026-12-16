import { ehDataValida, somarDias } from "./datas";
import { dividirMeioParaCima, ehCentavosValido } from "./dinheiro";
import type {
  Catalogo,
  CodigoErro,
  Composicao,
  Entrada,
  Faixa,
  MotivoForaDaTabela,
  Opcoes,
  ParticipacaoCotada,
  Plano,
  PlanoCotado,
  PlanoCotadoDetalhado,
  Resultado,
  ResultadoDetalhado,
  ResultadoErro,
  ResultadoForaDaTabela,
  TabelaDePreco,
} from "./tipos";
import { encontrarVeiculo, type VeiculoEncontrado } from "./veiculo";

const TIPOS_DE_VEICULO: readonly string[] = ["carro", "moto", "caminhao"];
export const CUPONS_ACEITOS: readonly number[] = [5, 10, 15];
const DIAS_DE_VALIDADE = 7;
const COMPOSICAO_VAZIA: Composicao = { servicos: [], adicionais: [] };

/** Cota um veículo. Função pura: só depende da entrada e do catálogo. */
export function cotar(
  entrada: Entrada,
  catalogo: Catalogo,
  opts: Opcoes & { detalhado: true },
): ResultadoDetalhado;
export function cotar(entrada: Entrada, catalogo: Catalogo, opts?: Opcoes): Resultado;
export function cotar(entrada: Entrada, catalogo: Catalogo, opts: Opcoes = {}): Resultado {
  if (!entradaValida(entrada)) return erro("entrada_invalida");

  const regional = resolverRegional(entrada, catalogo);
  if (typeof regional !== "string") return regional;

  const tabela = escolherTabela(catalogo.tabelas, regional, entrada.data);
  if (!tabela) return erro("sem_tabela_vigente");

  const fora = (
    motivo: MotivoForaDaTabela,
    categoria: string | null,
    extra: { teto_centavos?: number; cobre_desde?: number } = {},
  ): ResultadoForaDaTabela => ({
    status: "fora_da_tabela",
    regional,
    tabela: tabela.id,
    categoria,
    motivo,
    teto_centavos: extra.teto_centavos ?? null,
    cobre_desde: extra.cobre_desde ?? null,
  });

  const veiculo = classificarVeiculo(entrada, catalogo, tabela);
  if (!veiculo) return fora("nao_coberto", null); // R8
  const { categoria, ano_minimo } = veiculo;

  // R9: ano mínimo da marca na categoria; sem ano informado, não confere.
  if (ano_minimo != null && entrada.ano_modelo != null && entrada.ano_modelo < ano_minimo) {
    return fora("ano_nao_coberto", categoria, { cobre_desde: ano_minimo });
  }

  const valorFipe = entrada.valor_fipe_centavos;
  const faixasDaCategoria = tabela.faixas.filter((f) => f.categoria === categoria);
  if (faixasDaCategoria.length === 0) return fora("sem_faixa", categoria); // R10

  // R11: o teto é o maior fim de faixa da categoria, calculado das próprias faixas
  // para continuar certo quando o administrador editar a tabela.
  const teto = Math.max(...faixasDaCategoria.map((f) => f.fipe_ate_centavos));
  if (valorFipe > teto) return fora("acima_do_teto", categoria, { teto_centavos: teto });

  // R10: as duas pontas são da faixa.
  const faixa = faixasDaCategoria.find(
    (f) => f.fipe_de_centavos <= valorFipe && valorFipe <= f.fipe_ate_centavos,
  );
  if (!faixa) return fora("sem_faixa", categoria);

  const planos = planosDaFaixa(catalogo.planos, faixa, regional);
  if (planos.length === 0) return erro("sem_plano_na_faixa"); // R13
  const escolhido = entrada.plano || null;
  if (escolhido && !planos.some((p) => p.id === escolhido)) return erro("plano_indisponivel"); // R13

  // R14: adesão da faixa; vazia, vale a padrão da tabela. Igual em todos os planos.
  const adesaoDeTabela = faixa.adesao_centavos ?? tabela.adesao_padrao_centavos;

  const cotados: PlanoCotado[] = [];
  for (const plano of planos) {
    const composicao = plano.composicao[regional] ?? COMPOSICAO_VAZIA;

    // R19: só vale adicional da composição, com o preço dela. O que não está lá é ignorado.
    const pedidos = new Set(entrada.adicionais?.[plano.id] ?? []);
    const marcados = composicao.adicionais.filter((a) => pedidos.has(a.adicional));
    const idsMarcados = marcados.map((a) => a.adicional).sort();
    if (temConflito(idsMarcados, catalogo)) return erro("adicionais_conflitantes"); // R21

    // R20: adicionais somam só na mensalidade final. R24: a original é sempre a da tabela.
    const original = faixa.mensalidades[plano.id] as number;
    const somaAdicionais = marcados.reduce((soma, a) => soma + a.preco_centavos, 0);

    const cotado: PlanoCotado = {
      plano: plano.id,
      selecionado: plano.id === escolhido,
      qtd_servicos: composicao.servicos.length, // R18
      adicionais_marcados: idsMarcados,
      mensalidade_original_centavos: original,
      adicionais_centavos: somaAdicionais,
      mensalidade_final_centavos: aplicarCupom(original + somaAdicionais, entrada.cupom_pct),
      adesao_original_centavos: adesaoDeTabela,
      adesao_final_centavos: entrada.adesoes?.[plano.id] ?? adesaoDeTabela, // R23
    };
    cotados.push(
      opts.detalhado ? detalhar(cotado, plano, composicao, catalogo) : cotado,
    );
  }

  return {
    status: "ok",
    regional,
    tabela: tabela.id,
    categoria,
    faixa: [faixa.fipe_de_centavos, faixa.fipe_ate_centavos],
    participacao: calcularParticipacao(faixa, valorFipe),
    cobra_rastreador: faixa.cobra_rastreador, // R16: só informa, não tem preço.
    // R23: a adesão da cotação é a do plano escolhido; sem escolha, a de tabela.
    adesao_final_centavos:
      cotados.find((p) => p.selecionado)?.adesao_final_centavos ?? adesaoDeTabela,
    planos: cotados,
    valida_ate: somarDias(entrada.data, DIAS_DE_VALIDADE), // R25
  };
}

function erro(codigo: CodigoErro): ResultadoErro {
  return { status: "erro", codigo };
}

function entradaValida(e: Entrada): boolean {
  return (
    ehDataValida(e.data) &&
    TIPOS_DE_VEICULO.includes(e.tipo) &&
    typeof e.marca === "string" &&
    typeof e.modelo === "string" &&
    (e.ano_modelo == null || Number.isInteger(e.ano_modelo)) &&
    ehCentavosValido(e.valor_fipe_centavos) &&
    // R22: só 5, 10 ou 15.
    (e.cupom_pct == null || CUPONS_ACEITOS.includes(e.cupom_pct)) &&
    // R23: qualquer valor de zero pra cima.
    Object.values(e.adesoes ?? {}).every((v) => v == null || ehCentavosValido(v)) &&
    Object.values(e.adicionais ?? {}).every((v) => v == null || Array.isArray(v))
  );
}

function resolverRegional(entrada: Entrada, catalogo: Catalogo): string | ResultadoErro {
  // R3: a base precisa existir.
  const base = catalogo.bases.find((b) => b.id === entrada.base);
  if (!base) return erro("base_inexistente");

  const uf = entrada.uf?.trim().toUpperCase();
  if (!uf) {
    // R2: sem estado, só com base de uma regional só.
    return base.regionais.length === 1 ? base.regionais[0] : erro("uf_obrigatoria");
  }

  // R1: a regional sai do estado de circulação.
  const regional = catalogo.regionais.find((r) => r.ufs.some((u) => u.toUpperCase() === uf));
  if (!regional) return erro("uf_sem_regional");

  // R3: e a base precisa ter a regional habilitada.
  return base.regionais.includes(regional.id) ? regional.id : erro("regional_fora_da_base");
}

// R4: vigência com as duas pontas; se mais de uma servir, a de início mais recente.
// Datas AAAA-MM-DD comparam certo como texto.
function escolherTabela(
  tabelas: TabelaDePreco[],
  regional: string,
  data: string,
): TabelaDePreco | null {
  let escolhida: TabelaDePreco | null = null;
  for (const t of tabelas) {
    const vigente =
      t.regional === regional && t.vigente_de <= data && (!t.vigente_ate || data <= t.vigente_ate);
    if (vigente && (!escolhida || t.vigente_de > escolhida.vigente_de)) escolhida = t;
  }
  return escolhida;
}

function classificarVeiculo(
  entrada: Entrada,
  catalogo: Catalogo,
  tabela: TabelaDePreco,
): VeiculoEncontrado | null {
  // R5: caminhão vai direto pra categoria, sem consultar lista.
  if (entrada.tipo === "caminhao") return { categoria: "caminhao", ano_minimo: null };

  // R5: o tipo diz em quais categorias o veículo pode cair.
  const categorias = catalogo.categorias.filter((c) => c.tipo_veiculo === entrada.tipo);
  // R6: a lista é a da tabela escolhida.
  const lista = catalogo.listas_de_veiculos[tabela.lista_de_veiculos] ?? {};
  return encontrarVeiculo(entrada.marca, entrada.modelo, categorias, lista);
}

// R12: planos com mensalidade na faixa e que atendem a regional, na ordem do cadastro.
function planosDaFaixa(planos: Plano[], faixa: Faixa, regional: string): Plano[] {
  return planos
    .filter((p) => faixa.mensalidades[p.id] != null && p.regionais.includes(regional))
    .sort((a, b) => a.ordem - b.ordem);
}

// R15: uma só pra cotação. Fixa em centavos ou bps do valor FIPE, arredondada pela R17.
function calcularParticipacao(faixa: Faixa, valorFipe: number): ParticipacaoCotada {
  const p = faixa.participacao;
  return p.tipo === "fixa"
    ? { tipo: "fixa", bps: null, valor_centavos: p.centavos }
    : {
        tipo: "percentual",
        bps: p.bps,
        valor_centavos: dividirMeioParaCima(valorFipe * p.bps, 10_000),
      };
}

// R21: o conflito vale nos dois sentidos, mesmo que esteja cadastrado em um só.
function temConflito(marcados: string[], catalogo: Catalogo): boolean {
  return catalogo.adicionais.some(
    (a) => marcados.includes(a.id) && a.conflita_com.some((outro) => marcados.includes(outro)),
  );
}

// R22: desconto na mensalidade já com os adicionais, meio centavo pra cima (R17).
function aplicarCupom(mensalidade: number, cupom: number | null | undefined): number {
  return cupom == null ? mensalidade : dividirMeioParaCima(mensalidade * (100 - cupom), 100);
}

function detalhar(
  cotado: PlanoCotado,
  plano: Plano,
  composicao: Composicao,
  catalogo: Catalogo,
): PlanoCotadoDetalhado {
  return {
    ...cotado,
    nome: plano.nome,
    descricao: plano.descricao,
    // R18: na ordem da composição, com o detalhe quando houver.
    servicos: composicao.servicos.map(({ servico, detalhe }) => {
      const nome = catalogo.servicos.find((s) => s.id === servico)?.nome ?? servico;
      return detalhe ? `${nome} — ${detalhe}` : nome;
    }),
    adicionais: composicao.adicionais.map(({ adicional, preco_centavos }) => ({
      adicional,
      nome: catalogo.adicionais.find((a) => a.id === adicional)?.nome ?? adicional,
      preco_centavos,
      marcado: cotado.adicionais_marcados.includes(adicional),
    })),
  };
}
