# Fases 5 e 6: Funil e Configuração — plano para aprovação

Nada daqui foi implementado. Baseado no código e no banco como estão em 15/12/2026.

**Pronto quando:**

- o vendedor move uma negociação pelo funil no celular, sem arrastar, e informa o motivo ao perder;
- o admin edita os sete cadastros do playbook e a cotação seguinte já sai com a mudança;
- sem login, ou com login de vendedor, ninguém abre nem altera a Configuração;
- `npm test`, `npm run conferir` (10/10) e `npm run rls` continuam verdes.

## 1. O que descobri e muda o desenho

| Descoberta | Consequência |
|---|---|
| **O preço do adicional existe em dois lugares.** O cadastro guarda um preço sugerido, mas a conta usa o preço que está na composição do plano (R19). São 70 preços na composição, hoje todos iguais ao do cadastro | Mudar só o cadastro não mudaria a cotação. Ao salvar o adicional, a tela também atualiza os planos (seção 4) |
| **"Gerar cotação" compara valores, mas não serviços.** Se o admin tirar um serviço enquanto o vendedor está com a tela aberta, a proposta sai diferente do que ele viu, sem aviso | Incluir serviços e adicionais oferecidos na comparação |
| **O catálogo é lido em 17 consultas separadas.** Uma gravação do admin no meio delas pode misturar preços antigos e novos, e cotação gravada não se corrige | Ler tudo em uma função do banco, que enxerga um único momento |
| Não há cache nos preços: cada cotação lê o banco | A mudança vale na próxima cotação, sem nada a limpar |
| O banco já impede não admin de escrever nas 14 tabelas editáveis | As telas usam a sessão do admin, e não a chave secreta. Se uma tela errar, o RLS ainda barra |
| Apagar um plano leva junto a composição dele, sem aviso. Só a mensalidade em faixa impede | A tela confere e explica antes de excluir |
| Nada garante que sobre um admin ativo | Nova trava no banco |
| A negociação não tem onde guardar o motivo da perda | Nova coluna |

## 2. Banco: uma migration

| Item | O que faz |
|---|---|
| `negociacoes.motivo_perda` e `perda_detalhe` | Motivo obrigatório em Perdida e vazio nas outras etapas, garantido por `check`. Perdidas que já existirem recebem "Outro / não informado" |
| `salvar_regional`, `salvar_base`, `salvar_adicional`, `salvar_plano`, `salvar_tabela_preco` | Cada uma grava o cadastro e tudo o que depende dele em **uma transação**. Rodam com a permissão de quem chama, então o RLS vale dentro delas |
| `ler_catalogo(marca)` | Devolve o catálogo inteiro de um só momento, também sob RLS |
| Trava do último admin | Recusa desativar ou rebaixar o último admin ativo. Enfileira mudanças simultâneas, para dois admins não se desativarem ao mesmo tempo |
| `tabelas_preco.versao` | Se outro admin salvou a tabela depois que a tela abriu, a gravação é recusada em vez de apagar o trabalho dele |

As funções só podem ser chamadas por usuário logado. O anônimo não ganha nenhuma permissão.

## 3. Funil (`/funil`)

**No celular:** uma etapa por vez, com as cinco etapas no topo e a contagem de cada uma. **No
computador:** as cinco colunas lado a lado.

| Parte | Como funciona |
|---|---|
| Cartão | Cliente, veículo, valor do plano escolhido na última cotação, e o vendedor (para o admin). Tocar abre a negociação |
| Mover | Botão "Mover" no cartão, com as outras quatro etapas. Igual no celular e no computador, e funciona pelo teclado |
| Perdida | Pede o motivo antes de mover: preço, fechou com concorrente, não respondeu, desistiu, veículo sem cobertura, outro. "Outro" exige uma frase |
| Voltar de Perdida | Permitido, e limpa o motivo |
| Filtros | Busca por cliente, placa ou veículo; período de criação; vendedor (só admin). Ficam no endereço, então "voltar" os mantém |
| Dentro da negociação | O mesmo botão "Mover" e o motivo da perda, se houver |

- Gerar a primeira cotação continua levando de "Novo lead" para "Cotação". Cotar de novo não mexe
  nas outras etapas.
- Se a gravação falhar, o cartão volta ao lugar e a tela diz por quê.
- Arrastar cartões fica fora: no celular não ajuda, e o botão já resolve no computador.

## 4. Configuração (`/configuracao`)

### Quem entra

| Camada | O que garante |
|---|---|
| `proxy.ts` | Sem login, vai para `/entrar` |
| `exigirAdmin()` em cada página **e em cada ação** | Vendedor recebe "não encontrada". A ação confere de novo, porque pode ser chamada sem passar pela tela |
| RLS | Mesmo com falha no código acima, o banco recusa |
| Menu | O item só aparece para admin. É conveniência, não proteção |

### As telas

| Tela | O que edita | Cuidados |
|---|---|---|
| **Regionais** | Nome e estados | Cada estado pertence a uma regional só (R1). Marcar um estado de outra avisa e transfere na mesma gravação |
| **Bases** | Nome, público e regionais que atende | Ao menos uma regional |
| **Serviços** | Nome, tipo e descrição | |
| **Adicionais** | Nome, preço e conflitos | "Aplicar este preço nos planos" já vem marcado e diz quantos serão alterados. Conflito vale nos dois sentidos |
| **Planos** | Nome, descrição, tipo, ordem e regionais. Por regional: serviços em ordem, com detalhe, e adicionais com preço | Ordem por botões subir e descer. "Copiar de outra regional" evita montar a mesma lista cinco vezes |
| **Tabelas de preço** | Nome, vigência, adesão padrão e faixas por categoria | Ver abaixo |
| **Usuários** | Nome, papel, base, WhatsApp e situação | Ver abaixo |

Categorias e listas de veículos continuam só importadas, como o playbook permite.

**Excluir** só aparece como possível quando nada usa o item. Se estiver em uso, a tela diz por quem.

### Tabelas de preço

- **Uma categoria por vez**, porque são cerca de 50 faixas por tabela. Cada faixa tem FIPE de/até,
  mensalidade por plano, participação (valor ou %), adesão própria e rastreador.
- **Salva tudo ou nada.** Antes de enviar, a tela aponta a linha com erro: faixas sobrepostas, valor
  final menor que o inicial ou campo vazio. O servidor e o banco conferem de novo.
- **Buraco entre faixas** e **faixa sem mensalidade** são avisos, não bloqueios. Os dois são possíveis
  nas regras, mas costumam ser engano.
- **"Duplicar para nova vigência"** é o caminho sugerido para reajuste: a tabela atual continua no
  histórico.
- A lista mostra qual tabela está valendo hoje em cada regional e avisa se alguma ficou sem tabela.
- Excluir, só tabela que ainda não começou a valer. As outras se encerram pela data final.

### Usuários

- **Criar:** nome, e-mail, papel, base e WhatsApp. O sistema gera a senha inicial e mostra **uma vez**,
  para o admin repassar. A criação usa a chave secreta, só no servidor.
- **Se o perfil falhar depois do login criado,** o login é desfeito, para o e-mail não ficar preso.
- **Redefinir senha:** gera outra do mesmo jeito. Sem e-mail configurado, é a única recuperação.
- **Desativar em vez de excluir:** as cotações continuam com o nome de quem fez. O acesso cai na hora.
- **Vendedor precisa de base.** Admin não precisa.
- **Nunca sem admin:** ninguém se desativa nem tira o próprio papel de admin, e o banco recusa a
  retirada do último admin ativo.

## 5. O menu

No computador: Nova negociação, Funil, Negociações, Cotações e Configuração (admin). No celular, a
barra de baixo já está justa com três itens em 360 px. Proposta: **Nova, Funil, Cotações e Mais**, com
Negociações e Configuração dentro de "Mais". O Início entra na fase 7.

## 6. Como vou testar que a edição chega na cotação

**1. Em um Postgres descartável, com as migrations reais (`npm test`).** Para cada linha: cotar,
editar pela mesma função que a tela usa, cotar de novo e comparar ao centavo.

Isso acrescenta uma dependência só de desenvolvimento, o `@electric-sql/pglite` (Postgres em memória).
Até aqui eu o usava fora do repositório.

| Edição | O que muda na próxima cotação |
|---|---|
| Estado passa para outra regional | A regional e a tabela usadas |
| Base deixa de atender uma regional | A cotação daquele estado é recusada |
| Serviço renomeado, retirado ou reordenado | A lista do plano |
| Preço de adicional, com e sem "aplicar nos planos" | A mensalidade final muda só no primeiro caso |
| Novo conflito entre dois adicionais | O motor devolve `adicionais_conflitantes` |
| Plano deixa de atender uma regional | Some da cotação |
| Mensalidade, participação, adesão e limite da faixa | O valor correspondente, inclusive nas duas pontas da faixa |
| Nova vigência a partir de amanhã | Hoje usa a atual; amanhã, a nova |

Também confiro ali: gravação com erro no meio não deixa nada pela metade, dois admins salvando a mesma
tabela e o último admin.

**2. No navegador, no app de verdade.** O admin muda o preço, e o vendedor, em outra sessão:

- cota de novo e vê o valor novo;
- com uma tela aberta antes da mudança, é avisado ao gerar, e nada é gravado com o valor velho;
- abre a cotação e a proposta antigas, que **não mudaram**.

O banco é o mesmo da entrega. O teste copia a configuração antes, restaura no fim mesmo se falhar, e
compara as duas. Depois rodo `npm run conferir`, que precisa dar 10/10.

**3. Segurança.** Anônimo e vendedor em cada rota e em cada ação, com chamada direta, sem passar pela
tela. `npm run rls` passa a cobrir as funções novas, a trava do último admin e o motivo da perda.

## 7. Ordem dos commits

Cada um passa por testes, typecheck, lint e navegador antes do envio. Nenhum item entra no menu sem
funcionar.

| # | Commit | Por que nesta posição |
|---|---|---|
| 1 | `docs: plano das fases 5 e 6` | |
| 2 | `feat(banco): motivo da perda, gravações em transação e trava do último admin` | Base de todo o resto, com a leitura única do catálogo |
| 3 | `feat(funil): quadro, mover etapa e motivo da perda` | O playbook confere "a negociação aparece no funil" |
| 4 | `feat(configuracao): acesso só de admin, regionais, bases e serviços` | Fecha a segurança antes de existir o que proteger |
| 5 | `feat(configuracao): tabelas de preço` | O cadastro mais importante e o mais difícil |
| 6 | `feat(configuracao): adicionais e planos` | |
| 7 | `feat(configuracao): usuários` | |
| 8 | `docs: relatório de revisão das fases 5 e 6` | Espera sua aprovação |

### Se o prazo apertar

**Ponto de decisão: quarta, 16/12, à noite.** A quinta fica para a fase 7: Início, README, manual com
imagens, limpeza dos dados de teste e conferência final. Entregar sem o manual reprova.

Corto nesta ordem, e o que for cortado **não aparece na tela**:

1. "Copiar de outra regional" nos planos
2. Filtro de período no funil
3. Avisos de buraco entre faixas
4. Redefinir senha
5. Excluir cadastros (continua dando para criar e editar)
6. Aviso de tabela salva por outro admin

**Não corto:** checagem no servidor e RLS, gravação em transação, trava do último admin, mover etapa no
celular, motivo da perda e os testes da seção 6. Também não corto nenhuma das sete telas, porque o
playbook pede todas.

## 8. Decisões em aberto

| # | Pergunta | Recomendação | Alternativa |
|---|---|---|---|
| 1 | Mudar o preço do adicional altera os planos? | Sim, com a opção já marcada e a quantidade à vista | Só o cadastro, e editar plano por plano |
| 2 | Pode editar uma tabela que já está valendo? | Sim, com aviso. O playbook pede edição, e as cotações antigas são retratos | Só duplicar para nova vigência |
| 3 | Motivos da perda | Lista da seção 3, fixa no código como as etapas | Cadastro próprio, com mais uma tela |
| 4 | Vendedor pode reabrir Venda ou Perdida? | Sim, porque toque errado acontece | Só o admin |
| 5 | Menu do celular com "Mais" | Sim | Cinco itens, com texto menor |
| 6 | Quem avaliar terá o acesso de admin e pode alterar preços | Aceitar. Se precisar, `npm run seed -- --recarregar` volta aos dados originais. Ele falha se uma base criada depois estiver em uso | Admin de teste só leitura, que esconderia a edição |

## 9. Do que preciso de você

1. Respostas da seção 8. "Aprovo as recomendações" basta.
2. Sua autorização para aplicar a migration no Supabase e para os testes editarem a configuração desse
   banco, com cópia e restauração.
