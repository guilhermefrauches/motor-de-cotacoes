# Fase 1: motor de cálculo — relatório de revisão

Data: 15/12/2026. Escopo: motor puro em `src/lib/motor/`, sem banco e sem telas.

## 1. Resumo do `npm test`

| Total | Passou | Falhou | Tempo |
|---|---|---|---|
| 96 | 96 | 0 | 335 ms (Vitest 5.1.2) |

São 10 casos de conferência e 86 testes extras. `npm run typecheck` e `npm run lint` passam sem
avisos, e `npm run build` conclui.

## 2. Arquivos criados ou alterados

`playbook.md` e `dados.json` já existiam e não foram alterados. Todo o resto é novo.

```text
.
├── .gitignore                  (create-next-app; ignora .env*)
├── AGENTS.md                   (create-next-app)
├── README.md                   (create-next-app, ainda o texto padrão)
├── eslint.config.mjs           (create-next-app)
├── next.config.ts              (create-next-app)
├── package.json                (create-next-app + Vitest e scripts test, test:watch, typecheck)
├── package-lock.json
├── tsconfig.json               (create-next-app)
├── vitest.config.mts
├── docs/
│   ├── playbook.md             (recebido)
│   ├── dados.json              (recebido)
│   ├── decisoes.md
│   └── revisao/
│       └── fase-1.md
├── public/                     (create-next-app: 5 ícones .svg)
├── src/
│   ├── app/                    (create-next-app: favicon.ico, globals.css, layout.tsx, page.tsx)
│   └── lib/motor/
│       ├── cotar.ts            fluxo da cotação
│       ├── datas.ts            validação e soma de dias
│       ├── dinheiro.ts         arredondamento com inteiros
│       ├── index.ts            o que o resto do sistema importa
│       ├── mensagens.ts        textos dos erros e motivos
│       ├── normalizar.ts       comparação de marca e modelo
│       ├── tipos.ts            Catalogo, Entrada e Resultado
│       └── veiculo.ts          busca na lista de veículos
└── tests/
    └── motor.test.ts
```

## 3. Onde está cada regra

Linhas aproximadas. Arquivos em `src/lib/motor/`.

| Regra | O que diz | Arquivo | Função | Linha |
|---|---|---|---|---|
| R1 | Regional pelo estado de circulação | `cotar.ts` | `resolverRegional` | 167 |
| R2 | Sem estado, só base de uma regional | `cotar.ts` | `resolverRegional` | 163 |
| R3 | Base existe e atende a regional | `cotar.ts` | `resolverRegional` | 157 e 171 |
| R4 | Tabela vigente na data | `cotar.ts` | `escolherTabela` | 175 |
| R5 | Categorias possíveis pelo tipo | `cotar.ts` | `classificarVeiculo` | 196 |
| R6 | Lista da tabela escolhida | `cotar.ts` | `classificarVeiculo` | 201 |
| R7 | Normalização de marca e modelo | `normalizar.ts` | `normalizar` | 1 |
| R8 | Versão, família mais longa, desempate | `veiculo.ts` | `encontrarVeiculo`, `pesoDoModelo`, `venceDe` | 34, 53 e 65 |
| R9 | Ano mínimo da marca na categoria | `cotar.ts` | `cotar` | 62 |
| R10 | Faixa com as duas pontas; `sem_faixa` | `cotar.ts` | `cotar` | 69 e 76 |
| R11 | Teto da categoria | `cotar.ts` | `cotar` | 71 |
| R12 | Planos da faixa, na ordem do cadastro | `cotar.ts` | `planosDaFaixa` | 206 |
| R13 | `sem_plano_na_faixa` e `plano_indisponivel` | `cotar.ts` | `cotar` | 83 |
| R14 | Adesão da faixa ou padrão da tabela | `cotar.ts` | `cotar` | 87 |
| R15 | Participação fixa ou percentual | `cotar.ts` | `calcularParticipacao` | 213 |
| R16 | Rastreador só informa | `cotar.ts` | `cotar` | 127 |
| R17 | Meio centavo pra cima | `dinheiro.ts` | `dividirMeioParaCima` | 1 |
| R18 | Serviços da composição na regional | `cotar.ts` | `cotar` (quantidade), `detalhar` (textos) | 107 e 247 |
| R19 | Adicionais e preços da composição | `cotar.ts` | `cotar` | 94 |
| R20 | Adicional soma só na mensalidade final | `cotar.ts` | `cotar` | 100 |
| R21 | Adicionais que se excluem | `cotar.ts` | `temConflito` | 225 |
| R22 | Cupom | `cotar.ts` | `entradaValida`, `aplicarCupom` | 148 e 232 |
| R23 | Adesão combinada | `cotar.ts` | `entradaValida`, `cotar` | 150, 113 e 128 |
| R24 | Mensalidade original é sempre a da tabela | `cotar.ts` | `cotar` | 100 |
| R25 | Válida por 7 dias | `cotar.ts` | `cotar` | 132 |

## 4. Testes extras

86 testes. Os parametrizados aparecem em uma linha só, com a quantidade.

| Grupo | Teste | Qtd. | O que cobre |
|---|---|---|---|
| Conferência | são 10 | 1 | Nenhum caso do `dados.json` ficou de fora |
| Regional e base | aceita uf em minúscula e com espaço | 1 | R1 |
| | uf_sem_regional | 1 | R1, estado fora de qualquer regional |
| | uf_obrigatoria (ausente, `null`, vazia, espaço) | 4 | R2, base com várias regionais |
| | sem uf, base de uma regional só usa ela | 1 | R2, catálogo alterado |
| | regional_fora_da_base | 1 | R3, catálogo alterado |
| | base_inexistente | 1 | R3 |
| Vigência | SP em 18/09, 29/09 e 30/09 | 3 | R4, as duas pontas e a troca de tabela |
| | sem_tabela_vigente (SP em 17/09, PR em 29/09) | 2 | R4, antes da primeira tabela |
| | com duas vigentes, vale a mais recente | 1 | R4, em qualquer ordem do cadastro |
| Categoria | normaliza como nos exemplos do playbook | 1 | R7 |
| | exemplo do playbook: T-Cross e Gol | 2 | R8, por família |
| | modelo de uma marca não vale em outra | 1 | R8 |
| | o tipo limita as categorias | 1 | R5 |
| | entre famílias, vence a mais longa | 1 | R8, mesmo com desempate pior |
| | família vazia na lista não casa com tudo | 1 | Proteção contra dado ruim |
| Tabela antiga do Sudeste | desempate: 500 Cult, Pulse Drive, Sportage, 3008, Boxer | 5 | R8, empate real por versão e por família |
| | versão exata em carro vence a família COROLLA CROSS | 1 | R8, versão antes de família |
| | teto de importado é R$ 140 mil, com a borda | 1 | R6 e R11 |
| | teto de caminhonete também; o de carro é R$ 150 mil | 1 | R11, teto por categoria |
| | o mesmo importado volta a ter preço na tabela atual | 1 | R4 e R11 |
| Ano mínimo | Ford cobre desde 1993, Nissan desde 1995 | 2 | R9, ano anterior, exato e ausente |
| | vale só na categoria: Ford F-1000 1985 | 1 | R9 |
| Faixa e teto | FIPE nas bordas (0 a R$ 25.000,01) | 5 | R10, borda de cima e de baixo |
| | teto da moto | 1 | R11, no teto e um centavo acima |
| | sem_faixa: caminhão e van | 2 | R5 e R10 |
| Planos | plano_indisponivel (importado no Essencial, plano que não existe) | 2 | R12 e R13 |
| | fora da tabela vence plano_indisponivel | 1 | Decisão 4 |
| | sem_plano_na_faixa | 1 | R13, catálogo alterado |
| | plano fora da regional não aparece; ordem do cadastro | 1 | R12, catálogo alterado |
| Adesão, participação e rastreador | adesão própria da faixa, inclusive zero | 1 | R14, catálogo alterado |
| | rastreador só informa | 1 | R16, catálogo alterado |
| | participação: meio centavo pra cima | 1 | R15 e R17, exemplo do playbook |
| | arredondamento com inteiros | 1 | R17 |
| Adicionais | cada plano tem os seus | 1 | R20 |
| | ignora o que não existe e não soma repetido | 1 | R19 |
| | ignora adicional fora da composição | 1 | R19, app na motocicleta |
| | o preço é o da composição | 1 | R19, catálogo alterado |
| | adicionais_conflitantes | 1 | R21, nos dois sentidos e em plano não escolhido |
| | conflito não vale entre planos diferentes | 1 | R21 |
| Cupom | 5%, 10% e 15% em R$ 424,10 | 3 | R22, com meio centavo em 5% e 15% |
| | incide sobre mensalidade + adicionais | 1 | R22, sem mexer em adesão e participação |
| | 0, 1, 7, 20, -5 e 10,5 são entrada_invalida | 6 | R22 |
| | cupom null é o mesmo que sem cupom | 1 | Decisão 3 |
| Adesão combinada | guarda a original e usa a do plano escolhido | 1 | R23 |
| | zero é válido e pode ser maior que a de tabela | 1 | R23 |
| | sem plano escolhido, a da cotação é a de tabela | 1 | R23 |
| | -1, 10,5 e NaN são entrada_invalida | 3 | R23 |
| Entrada inválida | data, tipo, FIPE e ano inválidos | 6 | Decisão 3 |
| Validade | virada de ano e 29 de fevereiro | 2 | R25 |
| Detalhado | textos dos serviços e adicionais, mesmos números | 1 | R18, R19 e decisão 2 |
| | Essencial do Sudeste sem carro reserva nem para-brisa | 1 | R18 |
| Pureza | cotar não altera a entrada nem o catálogo | 1 | Função pura |

## 5. Mutações

Cada linha é uma quebra proposital, feita sozinha e desfeita em seguida. Depois da última, o código
foi comparado com a cópia original e estava idêntico.

| # | Regra | O que foi quebrado | Testes que falharam |
|---|---|---|---|
| 1 | R8 | Desempate invertido (vence o maior) | 6: os 5 de "desempate" e "teto de caminhonete também é R$ 140 mil" |
| 2 | R8 | Versão exata deixa de vencer família | "versão exata em carro vence a família COROLLA CROSS de caminhonete" |
| 3 | R4 | `vigente_ate` deixa de ser inclusivo | "SP em 2026-09-29 usa sudeste-2026-09-18" |
| 4 | R4 | Não troca para a tabela mais recente | "com duas vigentes, vale a de vigente_de mais recente" |
| 5 | R9 | Ano mínimo exato é recusado | "Ford Escort GL 1.8 cobre desde 1993" e "Nissan Sentra GXE 1.6 cobre desde 1995" |
| 6 | R14 | Adesão zero da faixa tratada como vazia | "adesão própria da faixa vence a da tabela, inclusive zero" |
| 7 | R21 | Conflito nunca é detectado | "adicionais_conflitantes, em qualquer ordem e mesmo em plano não escolhido" |
| 8 | R17 | Meio centavo arredonda para baixo | 4: "participação: meio centavo pra cima", "arredondamento com inteiros", cupom de 5% e de 15% |
| 9 | R11 | Valor igual ao teto é recusado | "teto de importado é R$ 140 mil, com a borda incluída" e "teto da moto" |

**Nenhum dos 10 casos de conferência falhou em nenhuma dessas mutações.** Só os testes extras
pegaram os erros.

As mutações cobrem 7 das 25 regras (R4, R8, R9, R11, R14, R17 e R21). As demais têm testes, mas não
passaram por essa verificação.

## 6. Decisões além das 6 aprovadas

| Decisão | Motivo | Em `decisoes.md`? |
|---|---|---|
| Teto calculado pelas faixas; o motor não lê `teto_centavos` | Continua certo quando o administrador editar uma faixa. Hoje os dois são iguais em todas as tabelas | Sim |
| Valor em um buraco entre faixas sai como `sem_faixa` | O playbook não prevê. Hoje não há nenhum buraco | Sim |
| Corolla Cross na tabela antiga do Sudeste: versões exatas em `carro`, as outras em `caminhonete_especial` | É a R8 aplicada à lista recebida, não uma exceção no código | Não |
| `@types/node` da versão 20 para a 22 | O Vitest 5 exige, e é a versão do Node usado no projeto | Não |
| Marca ou modelo vazio sai como `nao_coberto`, não como erro | O motor não acha o veículo. A tela vai exigir os campos | Não |
| Família vazia na lista é ignorada | Sem isso, casaria com qualquer modelo | Não |
| Adicional repetido na entrada soma uma vez só | Evita cobrar em dobro | Não |
| `uf` só com espaços vale como não informada | Cai na R2 | Não |

## 7. Pendências e pontos de dúvida

**Precisam da sua confirmação**

1. **Formato do erro.** `{ status: "erro", codigo }` é suposição, porque nenhum caso traz exemplo.
2. **Ordem dos erros.** Com mais de um problema, sai o primeiro desta ordem: entrada, base, regional,
   tabela, veículo, ano, faixa e teto, planos, adicionais. O playbook não define prioridade.
3. **E-mail neste relatório.** A seção 8 traz o e-mail do Git. Ele ficará público quando o repositório
   for enviado, aqui e na autoria dos commits. Se não quiser, troque antes do push.

**Para as próximas fases**

4. **Nomes da API FIPE.** Falta conferir se marca e modelo da API batem com a lista depois da
   normalização. Há marcas com mais de uma grafia, como `CAOA CHERY` e `CAOA CHERY/CHERY`.
5. **Ano de carro zero.** Conferir como a API FIPE informa o ano de veículo zero-quilômetro antes de
   passar para `ano_modelo`.
6. **Duas tabelas com o mesmo `vigente_de`** na mesma regional, ou **faixas sobrepostas**: o motor usa
   a primeira. O banco deve impedir os dois cadastros.
7. **R26 (retrato da cotação)** depende do banco e ficou para as fases 2 e 3.
8. **README e página inicial** ainda são os padrões do Next.js.

## 8. Identidade do Git

```text
$ git config user.email
gmoreira2610@gmail.com
$ git config user.name
guilhermefrauches
```

Nada foi alterado.

## 9. Anexo: código

### src/lib/motor/cotar.ts

```ts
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
const CUPONS_ACEITOS: readonly number[] = [5, 10, 15];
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
```

### src/lib/motor/veiculo.ts

```ts
import { normalizar } from "./normalizar";
import type { Categoria, ListaDeVeiculos } from "./tipos";

export interface VeiculoEncontrado {
  categoria: string;
  ano_minimo: number | null;
}

interface Candidato extends VeiculoEncontrado {
  desempate: number;
  /** Tamanho da família normalizada; versão exata vale infinito. */
  peso: number;
}

/**
 * Procura o veículo na lista da tabela escolhida.
 * `categorias` já vem filtrada pelo tipo do veículo (R5).
 */
export function encontrarVeiculo(
  marca: string,
  modelo: string,
  categorias: Categoria[],
  lista: ListaDeVeiculos,
): VeiculoEncontrado | null {
  // R7: entrada e lista são normalizadas do mesmo jeito.
  const marcaBuscada = normalizar(marca);
  const modeloBuscado = normalizar(modelo);
  if (!marcaBuscada || !modeloBuscado) return null;

  let melhor: Candidato | null = null;

  for (const categoria of categorias) {
    for (const item of lista[categoria.id] ?? []) {
      // R8: só na marca do veículo.
      if (normalizar(item.marca) !== marcaBuscada) continue;

      const peso = pesoDoModelo(modeloBuscado, item.versoes, item.familias);
      if (peso === 0) continue;

      const candidato: Candidato = {
        categoria: categoria.id,
        ano_minimo: item.ano_minimo,
        desempate: categoria.desempate,
        peso,
      };
      if (!melhor || venceDe(candidato, melhor)) melhor = candidato;
    }
  }

  return melhor && { categoria: melhor.categoria, ano_minimo: melhor.ano_minimo };
}

// R8.1: versão igual vence qualquer família. R8.2: entre famílias, vence a mais longa.
function pesoDoModelo(modelo: string, versoes: string[], familias: string[]): number {
  if (versoes.some((versao) => normalizar(versao) === modelo)) return Infinity;

  let maior = 0;
  for (const familia of familias) {
    const prefixo = normalizar(familia);
    if (prefixo.length > maior && modelo.startsWith(prefixo)) maior = prefixo.length;
  }
  return maior;
}

// R8.3: no empate entre categorias, vence a de menor `desempate`.
function venceDe(a: Candidato, b: Candidato): boolean {
  return a.peso === b.peso ? a.desempate < b.desempate : a.peso > b.peso;
}
```

### src/lib/motor/dinheiro.ts

```ts
// R17: divisão com meio centavo pra cima, só com inteiros (sem float).
// Vale para numerador >= 0 e divisor > 0.
export function dividirMeioParaCima(numerador: number, divisor: number): number {
  const resto = numerador % divisor;
  const quociente = (numerador - resto) / divisor; // divisão exata
  return resto * 2 >= divisor ? quociente + 1 : quociente;
}

export function ehCentavosValido(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && (valor as number) >= 0;
}
```

### src/lib/motor/normalizar.ts

```ts
// R7: tira acento, passa pra maiúscula e apaga tudo que não for letra ou número.
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}
```

## 10. Git log

```text
8ff5328 test(motor): casos de conferência e caminhos de erro
Co-Authored-By: Claude <noreply@anthropic.com>

c54e19b feat(motor): fluxo da cotação (R1–R4, R10–R25)
Co-Authored-By: Claude <noreply@anthropic.com>

1b0a386 feat(motor): busca do veículo na lista (R5–R9)
Co-Authored-By: Claude <noreply@anthropic.com>

46da215 feat(motor): tipos, normalização e arredondamento (R7, R17)
Co-Authored-By: Claude <noreply@anthropic.com>

87fb6ca docs: playbook, dados.json, decisoes.md e relatório de revisão da fase 1
Co-Authored-By: Claude <noreply@anthropic.com>

6b0b3d6 chore: setup Next.js, TypeScript, Tailwind, ESLint e Vitest
Co-Authored-By: Claude <noreply@anthropic.com>

```
