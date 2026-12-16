# Fase 2: banco, seed e RLS — plano para aprovação

Nada daqui foi implementado. Escopo da fase: migrations, seed, RLS, adaptador do catálogo e os testes
disso. As telas ficam para a fase 3.

**Pronto quando:** os 10 casos de conferência baterem com o catálogo lido do Supabase, e os testes de
acesso por perfil passarem.

## 1. Tabelas e colunas

Convenções: dinheiro em `integer` (centavos) com `check (>= 0)`; datas em `date`; ids do `dados.json`
mantidos como `text`, para o motor receber os mesmos códigos; RLS ligada em todas as tabelas.

### Configuração

| Tabela | Colunas | Observações |
|---|---|---|
| `regionais` | `id` pk, `nome` | |
| `regional_ufs` | `uf` pk, `regional_id` | Com a UF como chave, um estado não entra em duas regionais (R1) |
| `bases` | `id` pk, `nome`, `publico` | |
| `base_regionais` | `base_id`, `regional_id` | pk composta (R3) |
| `categorias` | `id` pk, `nome`, `tipo_veiculo`, `desempate` | Só importada |
| `servicos` | `id` pk, `nome`, `tipo` | |
| `adicionais` | `id` pk, `nome`, `preco_centavos` | Preço sugerido; o cobrado é o da composição (R19) |
| `adicional_conflitos` | `adicional_a`, `adicional_b` | `check (a < b)`: cada par uma vez só (R21) |
| `planos` | `id` pk, `nome`, `descricao`, `tipo_veiculo`, `ordem` | |
| `plano_regionais` | `plano_id`, `regional_id` | R12 |
| `plano_servicos` | `plano_id`, `regional_id`, `servico_id`, `detalhe`, `posicao` | 298 linhas; `posicao` guarda a ordem (R18) |
| `plano_adicionais` | `plano_id`, `regional_id`, `adicional_id`, `preco_centavos`, `posicao` | 70 linhas (R19) |

### Preços e veículos

| Tabela | Colunas | Observações |
|---|---|---|
| `listas_veiculos` | `id` pk | 6 listas |
| `lista_marcas` | `id`, `lista_id`, `categoria_id`, `marca`, `marca_normalizada`, `ano_minimo`, `familias text[]`, `versoes text[]` | 472 linhas; índice em (`lista_id`, `marca_normalizada`) |
| `tabelas_preco` | `id` pk, `regional_id`, `nome`, `vigente_de`, `vigente_ate`, `adesao_padrao_centavos`, `lista_id` | `unique (regional_id, vigente_de)` elimina o empate da R4 |
| `faixas` | `id`, `tabela_id`, `categoria_id`, `fipe_de_centavos`, `fipe_ate_centavos`, `adesao_centavos`, `participacao_tipo`, `participacao_centavos`, `participacao_bps`, `cobra_rastreador` | 298 linhas. `check`: fixa usa centavos, percentual usa bps. Restrição de exclusão impede faixas sobrepostas |
| `faixa_mensalidades` | `faixa_id`, `plano_id`, `mensalidade_centavos` | 388 linhas |

- **O teto não vira coluna.** O motor já o calcula pelas faixas.
- **Versões e famílias ficam em array**, e não em cerca de 16 mil linhas. A lista não é editada, e o
  motor sempre lê a marca inteira.
- **Vigências podem se sobrepor**, porque a R4 prevê isso.

### Operação

| Tabela | Colunas | Observações |
|---|---|---|
| `perfis` | `id` (= `auth.users.id`), `nome`, `papel` (`admin` ou `vendedor`), `base_id`, `whatsapp`, `ativo` | O WhatsApp alimenta o botão da proposta |
| `negociacoes` | `id uuid`, `vendedor_id`, `base_id`, `etapa`, `cliente_nome`, `cliente_celular`, `cliente_email`, `placa`, `tipo`, `marca`, `modelo`, `ano_modelo`, `valor_fipe_centavos`, `uf`, `criada_em`, `atualizada_em` | Etapas: `novo_lead`, `cotacao`, `em_negociacao`, `venda`, `perdida` |
| `cotacoes` | `id uuid`, `numero` (sequencial), `negociacao_id`, `vendedor_id`, `status`, `motivo`, `plano_id`, `mensalidade_final_centavos`, `adesao_final_centavos`, `valida_ate`, `retrato jsonb`, `criada_em` | As colunas soltas servem só para listar. O documento é o `retrato` |
| `propostas` | `id`, `cotacao_id` unique, `token` unique, `criada_em`, `enviada_em` | Separada porque `enviada_em` muda e a cotação não pode mudar |

O `retrato` traz tudo da R26: quem cotou, cliente, veículo, regional, tabela, faixa, categoria,
participação e planos com serviços e adicionais em texto. Também guarda a entrada enviada ao motor.
Planos e bases aparecem nele como texto, sem chave estrangeira, então mudanças na configuração não
afetam cotações antigas.

## 2. Seed

`npm run seed` executa `scripts/seed.ts`:

1. Lê `docs/dados.json` e confere referências: serviço, adicional, plano, regional e lista existem.
2. Converte com uma função pura, `paraLinhas(dados)`, que devolve as linhas de cada tabela.
   `marca_normalizada` usa a mesma `normalizar()` do motor.
3. Grava tudo em **uma transação**, pelo pacote `pg`. Se algo falhar, nada fica pela metade.
4. Confere as contagens: 5 regionais, 8 bases, 6 categorias, 26 serviços, 5 adicionais, 3 planos,
   6 tabelas, 298 faixas, 388 mensalidades e 472 marcas.
5. Cria os usuários de teste admin e vendedor pela API de administração do Auth, com e-mail e senha
   vindos do `.env.local`.

**Rodar de novo não apaga edições.** Com a configuração já preenchida, o script para e avisa.
`npm run seed -- --recarregar` refaz só a configuração e nunca toca em negociações e cotações.

## 3. RLS por perfil

| Dados | Anônimo | Vendedor | Admin |
|---|---|---|---|
| Configuração, preços e veículos | Nada | Lê | Lê e escreve |
| `lista_marcas`, `categorias` | Nada | Lê | Lê |
| `perfis` | Nada | Lê o próprio | Lê todos, edita |
| `negociacoes` | Nada | Lê, cria e edita as suas | Lê e edita todas |
| `cotacoes` | Nada | Lê as suas | Lê todas |
| `propostas` | Nada | Lê as suas | Lê todas |

- **Funções de apoio** `eh_admin()` e `usuario_ativo()`, em um schema não exposto pela API, com
  `security definer` e `search_path` vazio. Sem elas, a policy de `perfis` consultaria a si mesma.
- **Usuário desativado perde o acesso na hora**, mesmo com a sessão aberta, porque as policies
  conferem `ativo`.
- **Vendedor não muda o próprio papel nem a própria base.** Só admin escreve em `perfis`.
- **`vendedor_id` é sempre o usuário logado**, na criação e na edição. Vendedor não transfere nem cria
  negociação em nome de outro.
- **Ninguém insere em `cotacoes` e `propostas` pelo navegador.** Com permissão de INSERT, um vendedor
  poderia chamar a API do Supabase e gravar uma cotação com preço inventado.
- **Cadastro público desligado** no Supabase Auth. Usuários são criados pelo admin.

**Testes:** com a chave pública, entrar como anônimo, vendedor A, vendedor B e admin, e conferir cada
célula da tabela, incluindo as tentativas que devem falhar.

## 4. Cotação imutável

1. **Sem permissão:** nenhuma policy de UPDATE ou DELETE em `cotacoes`, e os privilégios são
   revogados.
2. **Trigger:** rejeita UPDATE, DELETE e TRUNCATE. É o que segura a chave de serviço, que ignora RLS.
3. **Sem exclusão em cascata:** negociação com cotação não pode ser apagada.
4. **Um caminho só para gravar:** a função `gravar_cotacao(...)`, executável apenas pelo servidor.
   Na mesma transação, ela grava a cotação, cria a proposta e move a negociação para "Cotação" se
   ainda estiver em "Novo lead".

Antes de gravar, a Server Action (fase 3) confere a sessão, confere se a negociação é do vendedor,
carrega o catálogo e **recalcula tudo**. Do navegador vêm só as escolhas, nunca os preços.

A data da cotação é a do servidor no fuso `America/Sao_Paulo`. A Vercel roda em UTC, e uma cotação
feita às 22h sairia com a data do dia seguinte.

## 5. Proposta pública sem expor a chave

- `/p/[token]` é um Server Component. A consulta roda no servidor, e o navegador recebe só o HTML.
- A chave de serviço fica em `SUPABASE_SECRET_KEY`, sem o prefixo `NEXT_PUBLIC_`, e é lida em um único
  arquivo com `import "server-only"`. Se um componente de navegador importá-lo, o build falha.
- O token é aleatório, com 128 bits. O número sequencial não serve de endereço, pois daria para
  adivinhar as outras propostas.
- A página monta um objeto só com o que o cliente pode ver. Ficam de fora e-mail e celular do
  cliente, ids internos e a entrada bruta.
- Token inexistente dá 404. A página leva `noindex` e não fica em cache compartilhado.
- O anônimo não tem policy nenhuma, então a chave pública não lê propostas.

Variáveis no `.env.local`, com um `.env.example` sem valores no repositório:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`,
`DATABASE_URL` (só para o seed) e as credenciais dos usuários de teste.

## 6. Do banco para o `Catalogo`

Duas partes, para testar sem banco:

- **`montarCatalogo(linhas): Catalogo`**, função pura que junta as linhas no formato que o motor já
  usa. O motor não muda.
- **`carregarCatalogo(supabase, { marca })`**, que faz as consultas com a sessão do usuário, portanto
  sob RLS.

Cuidados:

- **Listas filtradas pela marca**, usando `marca_normalizada`. O motor só olha a marca do veículo, e
  isso evita trazer todas as versões a cada cotação.
- **Limite de 1.000 linhas por consulta** do Supabase. Passar dele corta o resultado sem erro, e
  faltariam preços. As maiores tabelas de hoje estão abaixo (388 mensalidades), mas crescem a cada
  tabela nova. A leitura será paginada, com teste.
- **Ordem explícita** por `posicao` nos serviços e adicionais, porque o banco não garante ordem.
- **Conflitos nos dois sentidos** a partir do par único.

**Testes:**

1. Sem banco: `montarCatalogo(paraLinhas(dados))` passa nos 10 casos e nos mesmos veículos da tabela
   antiga do Sudeste.
2. Com banco: `npm run conferir` roda os 10 casos com o catálogo do Supabase. Serve também para
   conferir a produção antes da entrega.

## 7. Decisões que precisam da sua aprovação

| # | Pergunta | Recomendação | Alternativa |
|---|---|---|---|
| 1 | O admin vê as negociações de todos? | Sim, vê e edita | Ver sem editar |
| 2 | Onde fica o cliente? | Dentro da negociação. O fluxo não pede cadastro separado | Tabela `clientes`, útil para reaproveitar, com mais telas |
| 3 | Uma negociação pode ter várias cotações? | Sim. Como a cotação não muda, refazer gera outra | Uma só por negociação |
| 4 | O número da cotação pode pular? | Sim. Uma gravação que falha pode consumir um número | Sequência sem buracos, que põe as gravações em fila |
| 5 | Proposta vencida ainda abre? | Sim, com aviso de vencida e o botão do WhatsApp | Bloquear a página |
| 6 | Fora da tabela gera link público? | Não. Grava a cotação com o motivo, só para o vendedor | Gerar proposta sem planos |
| 7 | Precisa escolher um plano para gerar a cotação? | Sim, se houver planos. A proposta destaca o escolhido | Permitir sem escolha |
| 8 | Vendedor cota por outra base? | Não, sempre pela base do perfil. Admin escolhe | Escolha livre |
| 9 | Como excluir itens da configuração em uso? | O banco impede e a tela explica | Campo "ativo" em cada cadastro |
| 10 | Seed por conexão direta ao Postgres? | Sim, pela transação única. Exige a `DATABASE_URL` | Só pela API, sem transação |

## 8. Do que preciso de você

1. Um projeto no Supabase e as chaves no seu `.env.local`. Não cole as chaves no chat.
2. As respostas da seção 7. "Aprovo as recomendações" basta.

**Prazo:** a entrega é 17/12 às 19h. Se apertar, a edição completa da Configuração (fase 6) é a mais
trabalhosa, mas o playbook a pede e reprova botão sem ação. Sugiro publicar na Vercel já no fim da
fase 3, para o caminho do cliente à proposta estar no ar cedo.

## 9. Commits previstos

1. `feat(db): schema da configuração, preços e veículos`
2. `feat(db): negociações, cotações imutáveis e propostas`
3. `feat(db): RLS por perfil`
4. `feat(seed): carga do dados.json e usuários de teste`
5. `feat(catalogo): adaptador do banco para o motor`
6. `test(db): acesso por perfil e conferência com o banco`
