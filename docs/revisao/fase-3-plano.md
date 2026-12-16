# Fase 3: do login à proposta no ar — plano para aprovação

Nada daqui foi implementado. Baseado na documentação local do Next 16.5 e em testes feitos na API FIPE
em 15/12/2026.

**Pronto quando:** no endereço da Vercel, em aba anônima e em tela de celular, o vendedor de teste
entra, cria a negociação, cota, ajusta, gera a cotação e abre a proposta pelo link. `npm test`,
`npm run conferir` e `npm run rls` continuam verdes.

## 1. O que descobri e muda o desenho

| Descoberta | Consequência |
|---|---|
| A API FIPE libera **500 chamadas por dia por IP**. Cada veículo novo gasta 4 | Chamar **do navegador**: cada vendedor usa a própria cota. Pela Vercel, todos dividiriam o mesmo limite |
| Todas as marcas das listas existem na API com o mesmo nome, depois da normalização. Conferi também os modelos de VW, Ford e Fiat: nenhuma versão da lista falta na API | O veículo escolhido na FIPE encontra a lista sem conversão |
| Carro zero-quilômetro vem com ano **32000** | Gravar como veio e mostrar "Zero km". O motor já trata certo |
| No Next 16, `middleware.ts` virou `proxy.ts`, indicado só para checagem rápida | A permissão de verdade fica no servidor, junto dos dados, e no RLS |
| O projeto usa Cache Components: ler sessão ou `params` fora de `<Suspense>` é erro de build | Cada página tem uma casca estática e o conteúdo carrega dentro dela |
| O Next mantém telas visitadas na memória, com o que foi digitado | "Nova negociação" precisa ser limpa ao sair, senão reaparece com os dados do cliente anterior |
| Página em streaming sempre responde HTTP 200 | Proposta inexistente mostra "não encontrada" com `noindex`, mas sem o código 404 previsto no plano anterior |

## 2. Rotas e telas

| Rota | Acesso | O que tem |
|---|---|---|
| `/entrar` | Público | E-mail e senha. Com sessão aberta, vai para `/negociacoes` |
| `/` | Logado | Leva a `/negociacoes` até o Início existir (fase 7) |
| `/negociacoes` | Logado | Lista: cliente, veículo, etapa e última cotação. Vendedor vê as suas; admin vê todas, com o vendedor |
| `/negociacoes/nova` | Logado | Cliente e veículo |
| `/negociacoes/[id]` | Dono ou admin | Cotar, ajustar e gerar, numa tela só. Cotações anteriores no fim |
| `/negociacoes/[id]/editar` | Dono ou admin | Corrigir cliente ou veículo. Não altera cotações já geradas |
| `/cotacoes` | Logado | Histórico: número, data, cliente, plano, valor e validade |
| `/cotacoes/[id]` | Dono ou admin | O retrato gravado, com copiar link, enviar no WhatsApp e abrir proposta |
| `/p/[token]` | Público | A proposta |

**Cotações entra nesta fase** porque o playbook a pede no menu e nenhuma fase do plano original a
cobria. É também como o vendedor reencontra um link já gerado.

**Menu:** Nova negociação, Negociações e Cotações. Início, Funil e Configuração só aparecem quando
funcionarem. Seu pedido diz "ficam visíveis, mas só entram no menu quando funcionarem"; entendi que
não devem aparecer antes.

### Nova negociação

1. **Cliente:** nome e celular obrigatórios, e-mail opcional.
2. **Veículo:** tipo, marca, modelo, ano e valor, um depois do outro, com busca por texto. São mais de
   500 modelos só na VW.
3. **Circulação e placa:** estado obrigatório quando a base atende mais de uma regional. Placa
   opcional, porque carro novo não tem.
4. **Base:** a do perfil. Só o admin escolhe.

"Salvar e cotar" grava a negociação e abre a cotação.

### Cotar, ajustar e gerar

- **Planos lado a lado** com mensalidade, adesão, participação e serviços. O que só um dos planos tem
  aparece marcado, para o vendedor explicar a diferença.
- **Ajustes:** escolher o plano, marcar adicionais em cada plano, cupom (sem, 5, 10 ou 15%) e adesão
  combinada. Tudo recalcula na hora.
- **Mudança visível:** com cupom ou adicional, o valor de tabela aparece ao lado do final.
- **"Gerar cotação"** só fica disponível com um plano escolhido, e o botão diz isso enquanto falta.

### Fora da tabela e erros

Sem código técnico, e sempre com um próximo passo:

| Situação | O que o vendedor lê |
|---|---|
| `acima_do_teto` | "Esse veículo vale R$ 167.368,00 e a tabela cobre até R$ 150.000,00." |
| `ano_nao_coberto` | "Para essa marca, cobrimos a partir de 1993." |
| `nao_coberto` | "Sem plano disponível para esse veículo." Com atalho para conferir marca e modelo |
| `sem_faixa` | "Ainda não temos preço para van." |
| `uf_obrigatoria` | "Escolha o estado de circulação." Com o campo em destaque |
| `regional_fora_da_base` | "Sua base não atende a regional desse estado. Fale com o administrador." |
| `adicionais_conflitantes` | "Esses adicionais não podem ir juntos." No plano em que aconteceu |

Fora da tabela, o botão vira **"Registrar cotação sem preço"**: grava o motivo e não gera link.

## 3. FIPE com fallback manual

- **Cache no navegador:** marcas, modelos e anos ficam guardados por 24 horas. Repetir um veículo quase
  não gasta cota.
- **Falha ou limite** (erro 429, 8 segundos sem resposta ou sem internet): aviso "A FIPE não respondeu.
  Preencha à mão", mantendo o que já foi escolhido, com opção de tentar de novo.
- **No modo manual, marca e modelo têm sugestões da nossa lista.** Texto livre puro faria um erro de
  digitação virar "sem plano disponível".
- **O valor pode ser corrigido à mão** a qualquer momento, como pede o playbook.

## 4. Componentes

```text
src/
├── proxy.ts                      renova a sessão e redireciona quem não entrou
├── app/
│   ├── layout.tsx                fontes, título e ícone
│   ├── entrar/                   page, formulário, ação
│   ├── (app)/
│   │   ├── layout.tsx            menu, usuário e sair
│   │   ├── negociacoes/          lista, nova, [id], [id]/editar, ações
│   │   └── cotacoes/             lista, [id], ações
│   └── p/[token]/                proposta, não encontrada
├── components/
│   ├── ui/                       shadcn/ui
│   ├── marca/                    Logo, Simbolo
│   ├── negociacao/               FormularioNegociacao, BuscaFipe, CampoDinheiro, CampoPlaca
│   ├── cotacao/                  Cotador, CartaoPlano, Ajustes, BarraResumo, AvisoSemPreco
│   └── proposta/                 Documento, PlanoProposta, BotaoWhatsApp
└── lib/
    ├── supabase/                 servidor.ts, proxy.ts, servico.ts (chave secreta)
    ├── sessao.ts                 usuário atual e papel
    ├── negociacoes.ts, cotacoes.ts, propostas.ts   acesso aos dados, só servidor
    ├── catalogo/recortar.ts      só a tabela e a marca do veículo
    ├── cotacao/retrato.ts        monta o documento da R26
    ├── fipe.ts                   cliente da API, só navegador
    └── formato.ts                dinheiro, data, telefone e placa
```

Pacotes novos: `@supabase/ssr`, `server-only`, `zod` e os componentes do shadcn/ui.

## 5. Servidor e navegador

| Onde | O que roda |
|---|---|
| **Proxy** | Renova o cookie da sessão. Sem sessão, manda para `/entrar`. Não consulta o banco e não passa por `/p/` |
| **Servidor, ao abrir a tela** | Sessão e perfil, leitura das negociações e cotações sob RLS, catálogo |
| **Navegador** | Formulários, busca na FIPE e recálculo dos ajustes |
| **Server Actions** | Entrar, sair, salvar negociação, gerar cotação e marcar proposta como enviada |

**Recálculo na tela.** O motor é uma função pura, então roda no navegador sem esperar o servidor. Ele
recebe um catálogo recortado, com só a tabela e a marca do veículo: cerca de 36 KB, ou 4 KB
comprimidos. São dados que o vendedor já pode ler.

**Gerar cotação.** O navegador envia o id da negociação, as escolhas e o total que estava na tela. O
servidor:

1. confere a sessão, o perfil ativo e se a negociação é dele;
2. lê o veículo **do banco** e o catálogo atual;
3. recalcula tudo, com a data de hoje em São Paulo;
4. se o total mudou em relação à tela, **não grava** e avisa "Os preços foram atualizados, confira";
5. monta o retrato e chama `gravar_cotacao` com a chave secreta.

O total enviado serve só para essa comparação e nunca é gravado.

**Proteção em três camadas:** o proxy tira quem não entrou, cada página e ação confere o usuário no
servidor, e o RLS impede a leitura mesmo se as duas falharem. Abrir a negociação de outro vendedor dá
"não encontrada". Nesta fase a diferença entre os perfis é ver todas e escolher a base. A área só de
admin chega com a Configuração, na fase 6, com a mesma checagem de papel.

## 6. Proposta pública

### Sem expor a chave

- `SUPABASE_SECRET_KEY` é lida em um único arquivo, `lib/supabase/servico.ts`, com
  `import "server-only"`. Se um componente de navegador importá-lo, o build falha.
- A página roda no servidor: confere o formato do token, busca por ele e monta **um objeto novo** só
  com o que o cliente pode ver. O navegador recebe HTML pronto.
- Ficam de fora: e-mail e celular do cliente, ids internos, base e a entrada do motor.
- A página não fica em cache e leva `noindex`.
- **Verificação:** depois do build, procuro a chave e o nome da variável nos arquivos enviados ao
  navegador, e os dados omitidos no HTML da proposta.

### O documento

Na ordem em que o cliente lê, no celular:

1. Logo, "Proposta nº" e data.
2. Nome do cliente e o veículo, com placa, ano e valor FIPE.
3. **O plano escolhido em destaque:** mensalidade, adesão, participação, serviços e adicionais.
4. Os outros planos, para comparar. No computador ficam lado a lado; no celular, um abaixo do outro.
5. Validade, quem atendeu e o botão de WhatsApp, que no celular fica fixo no rodapé.

**Vencida:** faixa no topo com "Esta proposta venceu em 22/12/2026. Os valores podem ter mudado." O
botão continua e pede uma nova.

**WhatsApp:** o link usa o número do vendedor da negociação, com 55 na frente quando falta. A mensagem
já vai com o número da proposta e o veículo. Sem número no perfil, o botão não aparece na proposta, e
o vendedor é avisado na tela da cotação.

Imprimir ou salvar em PDF funciona com um estilo de impressão próprio.

## 7. Uso no celular

- Menu inferior com os três itens no celular, lateral no computador.
- Resumo fixo no rodapé da cotação, com o plano, a mensalidade final e "Gerar cotação", para o valor
  não sumir enquanto o vendedor ajusta.
- Planos empilhados, com os serviços recolhidos e o que difere à mostra.
- Teclado numérico em dinheiro, celular e ano. Campos com letra de 16 px, para o iPhone não dar zoom.
- Áreas de toque de pelo menos 44 px.
- Verificação em 360, 390 e 1280 px, sem rolagem lateral.

## 8. Marca: Atalaia Proteção Veicular

Atalaia é a torre de vigia. A marca parte dessa ideia: alguém acordado, olhando a estrada por você.

| Elemento | Proposta |
|---|---|
| **Símbolo** | Torre em traço simples com um facho de luz para a direita. Funciona em uma cor e em 16 px |
| **Logo** | Símbolo, "Atalaia" em destaque e "Proteção Veicular" menor embaixo |
| **Azul-noite** `#14284B` | Cor principal: cabeçalhos, botões e texto sobre âmbar |
| **Farol** `#F5A524` | Só para destacar: plano escolhido e o facho do logo |
| **Névoa** `#EEF2F7` | Fundo do app |
| **Grafite** `#1E2633` e `#55627A` | Texto principal e secundário |
| **Estados** | Verde `#1B7F4B`, vermelho `#B42318` |
| **Tipografia** | Archivo em títulos e valores, Source Sans 3 no texto, com algarismos alinhados |

Todos os pares de texto e fundo passam de 4,5:1 de contraste. Sobre âmbar o texto é sempre azul-noite
(7,2:1), porque branco daria 2,0:1. O tema é só claro: proposta é documento.

## 9. Deploy na Vercel

Você importa o repositório do GitHub no painel da Vercel. Cada push na `main` publica sozinho.

| Variável | Configurar? | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sim | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sim | |
| `SUPABASE_SECRET_KEY` | Sim, como **Sensitive** | Sem `NEXT_PUBLIC_` |
| `DATABASE_URL` | **Não** | Só para os scripts na sua máquina. Dá acesso total ao banco |
| `SEED_*` | **Não** | Só para o seed |

Também no painel:

- **Região das funções:** São Paulo (`gru1`), a mesma do banco (`sa-east-1`). No padrão, cada consulta
  iria aos Estados Unidos e voltaria.
- **Node.js:** 22.x.
- **Supabase > Authentication > URL Configuration:** o endereço da Vercel em *Site URL*.

Configure as variáveis **antes** do primeiro deploy: as `NEXT_PUBLIC_` são gravadas no build. Publico
logo depois do login, no commit 4, para descobrir cedo qualquer problema de ambiente.

## 10. Decisões em aberto

| # | Pergunta | Recomendação | Alternativa |
|---|---|---|---|
| 1 | **Onde testar a gravação?** O único banco é o da entrega, e cotação gravada não se apaga | Testar nele e, antes da entrega, limpar tudo uma vez, com você aprovando. Também zera a numeração | Um segundo projeto no Supabase só para desenvolvimento |
| 2 | **O WhatsApp 11999999999 pode ser de alguém.** Quem avaliar vai tocar no botão | Trocar pelo seu número antes da entrega | Manter |
| 3 | WhatsApp do admin de teste | Criar `SEED_ADMIN_WHATSAPP`. Sem ele, as propostas do admin saem sem botão | Deixar sem |
| 4 | Aprova a marca da seção 8? | Sim. Mostro o logo e a tela de login antes de aplicar no resto | Ajustar cores ou símbolo agora |
| 5 | Cotações no menu já nesta fase? | Sim | Deixar para a fase 5, com o funil |
| 6 | Avisar na proposta que a marca é fictícia? | Sim, uma linha discreta no rodapé: o link é público | Só no README |
| 7 | Negociação em "Venda" ou "Perdida" aceita nova cotação? | Sim, sem mudar a etapa | Bloquear |
| 8 | Os ajustes ficam salvos antes de gerar? | Não. Sair da tela volta ao padrão, e a tela avisa antes | Salvar rascunho, com mais uma tabela |
| 9 | Recuperação de senha | Fora. Exige configurar envio de e-mail; o admin cria os acessos | Incluir na fase 6 |

## 11. Testes

- **`npm test`:** retrato completo conforme a R26; catálogo recortado dá o mesmo resultado que o
  completo nos 10 casos; formatos de dinheiro, telefone e placa; leitura do preço da FIPE; mensagem
  para cada erro e motivo.
- **No navegador**, contra o app rodando: o caminho inteiro em tela de celular e de computador; FIPE
  fora do ar; veículo acima do teto; vendedor tentando abrir negociação alheia; proposta vencida.
- **Adulteração:** enviar total e preços falsos para "gerar cotação" e conferir que nada é gravado.

## 12. Ordem dos commits

1. `docs: plano das fases 2 e 3`
2. `fix(seed): atualiza o WhatsApp dos usuários de teste` (a mudança em `scripts/seed.ts` já está feita e
   não foi commitada)
3. `feat(marca): Atalaia, cores, tipografia e componentes base`
4. `feat(auth): login, logout, proteção das rotas e layout` → **primeiro deploy**
5. `feat(negociacoes): lista, cadastro e FIPE com preenchimento manual`
6. `feat(cotacao): planos lado a lado, ajustes e motivos`
7. `feat(cotacao): gerar cotação no servidor e histórico`
8. `feat(proposta): link público e WhatsApp`
9. `docs: relatório de revisão da fase 3` (espera sua aprovação)

**Se o prazo apertar** (17/12 às 19h), o que pode ficar para depois sem travar o caminho: editar
negociação, marcação das diferenças entre planos e estilo de impressão. As fases 5 e 6 ainda vêm, e a
Configuração é exigência do playbook.

## 13. Do que preciso de você

1. Respostas da seção 10. "Aprovo as recomendações" basta.
2. Um número de WhatsApp seu, colocado direto no `.env.local`, se aprovar o item 2.
3. Importar o repositório na Vercel com as três variáveis, quando eu avisar no commit 4.
