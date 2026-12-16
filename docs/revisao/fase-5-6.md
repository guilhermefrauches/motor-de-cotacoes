# Fases 5 e 6: funil e configuração — relatório de revisão

Data: 16/12/2026. Publicado em https://motor-de-cotacoes-zeta.vercel.app, commit `b199aa4`.
Este relatório não foi commitado.

**Os sete commits do plano estão no ar, sem nenhum corte.** O vendedor move a negociação no funil, e o
admin edita regionais, bases, serviços, adicionais, planos, tabelas de preço e usuários. O que ele salva
vale na cotação seguinte.

**Um ponto precisa da sua decisão antes da entrega:** quem avaliar com o admin de teste pode trocar a
senha do vendedor de teste ou desativá-lo, e hoje nenhum comando desfaz isso (seção 7, item 1).

## 1. Resumo dos testes

| Verificação | Onde | Resultado |
|---|---|---|
| `npm test` | Local, com Postgres em memória | 226 de 226 (eram 183 na fase 3) |
| `npm run typecheck` e `npm run lint` | Local | Sem avisos |
| `npm run conferir`, depois da última restauração | Supabase | **10 de 10** |
| `npm run rls` | Supabase | 38 de 38 (eram 31) |
| Navegador, build de produção | Local | 387 de 387 |
| Navegador, os mesmos testes | **Site publicado** | 387 de 387 |
| Chave secreta nos arquivos do navegador | Build local | 0 ocorrências em 48 arquivos |

Os testes de navegador rodam no Chrome, por script, e ficam fora do repositório.

| Roteiro | Verificações | O que cobre |
|---|---|---|
| Acesso, negociação, cotação, geração e proposta | 125 | Os mesmos da fase 3, repetidos a cada commit |
| Funil | 37 | Quadro, filtros, mover, motivo da perda, reabrir, teclado, sem internet, adulteração |
| Regionais, bases e serviços | 53 | Rotas, edição refletida na cotação, uso impede excluir, aviso ao sair |
| Tabelas de preço | 51 | Limites de faixa, sobreposição, vigência, duas abas, duplicar, encerrar |
| Adicionais e planos | 74 | Preço, conflito, composição por regional, plano novo até aparecer na cotação |
| Usuários | 47 | Criar, entrar, trocar senha, desativar, promover, chamadas diretas |

Sem rolagem lateral em 360 px no funil e nas telas da Configuração testadas, e em 1280 px nas telas de
edição com mais campos.

Os testes copiam a configuração antes, restauram no fim mesmo se falharem, e comparam as duas. A última
comparação não achou diferença.

## 2. A edição chega na cotação

Em cada linha, o admin salvou pela tela e o vendedor, em outra sessão, cotou de novo.

| Edição | O que o vendedor viu |
|---|---|
| Paraná passa do Sul para o Sudeste | A cotação usa a tabela do Sudeste |
| Base deixa de atender uma regional | A cotação daquele estado explica por que não há preço |
| Serviço renomeado | Nome novo na lista do plano |
| Serviço retirado, reordenado e com detalhe | Lista nova só naquele plano e regional; a proposta gerada depois sai igual |
| Adicional de R$ 60,00 para R$ 65,50, aplicando nos planos | R$ 121,92 + 65,50 = R$ 187,42 |
| O mesmo adicional, sem aplicar nos planos | A cotação continua igual, como a tela avisa |
| Novo conflito entre dois adicionais | Marcar um desmarca o outro |
| Plano sai do Sudeste | Some da cotação de São Paulo e continua no Sul |
| Plano novo | Só aparece depois de ganhar preço em uma tabela |
| Mensalidade de R$ 121,92 para R$ 200,01 | R$ 200,01 |
| Limite de faixa em R$ 16.000,00 | R$ 16.000,00 e R$ 16.000,01 caem em faixas diferentes |
| Participação de 7,25% | R$ 2.175,00 em um carro de R$ 30.000,00 |
| Vigência futura | Hoje vale a atual; no dia, a nova entra sozinha |

**O que já existia não muda.** Uma cotação e uma proposta geradas antes da edição continuaram com o
mesmo texto e o mesmo preço.

**Tela aberta antes da edição.** Ao gerar, o vendedor é avisado de que os dados foram atualizados e nada
é gravado. Isso vale para preço e também para serviço que saiu do plano.

## 3. Segurança

São três barreiras independentes: o servidor confere quem é, a gravação usa a sessão da própria pessoa,
e o RLS confere no banco.

### Rotas

| Rota | Anônimo | Vendedor | Admin |
|---|---|---|---|
| `/funil` | Vai ao login | Só as suas | Todas, com filtro por vendedor |
| `/configuracao` | Vai ao login | Não encontrada | Abre |
| `/configuracao/` regionais, bases, servicos, adicionais, planos, tabelas, usuarios | Vai ao login | Não encontrada | Abre |
| As mesmas, com `/novo` ou `/[id]` | Vai ao login | Não encontrada | Abre |

As 15 páginas da Configuração chamam `exigirAdmin()` antes de ler qualquer dado. Os testes abriram a
lista de cada cadastro e, em cada um, pelo menos um formulário, como anônimo e como vendedor.

### Ações, chamadas direto, sem passar pela tela

| Ação | Quem pode | Como foi testada |
|---|---|---|
| `moverEtapa` | Dono da negociação ou admin | Chamada adulterada: negociação de outro, etapa inventada e perda sem motivo, todas recusadas |
| `salvarRegional` | Admin | Direta: vendedor e anônimo recusados |
| `salvarTabela` | Admin | Direta: idem; o servidor também recusa faixas sobrepostas |
| `salvarAdicional` | Admin | Direta: idem; preço negativo recusado |
| `salvarPlano` | Admin | Direta: vendedor e anônimo recusados |
| `excluirCadastro` | Admin | Direta: vendedor recusado em planos; nem o admin exclui tabela em vigor ou plano com preço |
| `criarUsuario` | Admin | Direta: vendedor e anônimo recusados; vendedor sem base recusado |
| `salvarUsuario` | Admin | Direta: vendedor não se promove nem reativa outro; admin não tira o próprio acesso |
| `redefinirSenha` | Admin | Direta: vendedor e anônimo recusados; a própria senha, recusada |
| `salvarBase`, `salvarServico` | Admin | **Não** chamadas direto pelo navegador. Usam a mesma função de `salvarRegional`, e o `npm run rls` confere que o banco recusa a gravação do vendedor |

Em cada recusa, conferi no banco que nada mudou. Ao salvar regional, tabela, adicional e plano e ao criar usuário,
repeti a mesma chamada com a sessão do admin, e ela gravou. Isso mostra que a recusa veio da permissão, e
não de uma chamada malfeita.

### Usuários e chave secreta

- A chave secreta cria a conta, troca a senha, lê os e-mails e desfaz uma conta que ficou sem perfil.
  Nome, papel e base são gravados sob RLS.
- Se o perfil falha depois do login criado, o login é desfeito. Testei com uma base inexistente.
- Desativar corta o acesso na hora, mesmo com a sessão aberta.
- **Trocar a senha não corta na hora.** As sessões são encerradas, mas o acesso já aberto pode durar até
  uma hora. Para cortar já, desative o usuário.
- O banco recusa a retirada do último admin ativo.

## 4. Cortes

Nenhum item da lista de corte foi usado. Nada ficou na tela sem ação.

## 5. Decisões novas

As decisões do plano foram seguidas. Estas surgiram na implementação e estão em `docs/decisoes.md`, salvo
as duas marcadas:

| Decisão | Motivo |
|---|---|
| Gerar cotação recusa também se mudou serviço ou adicional, não só preço | A proposta nunca sai diferente do que o vendedor viu |
| O catálogo é lido em uma consulta só | Uma gravação no meio da leitura misturaria preços antigos e novos |
| No celular, "Mais" só aparece para o admin | O vendedor tem quatro itens, e os quatro cabem na barra |
| Dois cadastros do mesmo tipo não têm o mesmo nome | Evita escolher o errado na lista |
| Regional e lista de veículos da tabela só se escolhem ao criar | Trocar depois mudaria o preço de outra regional sem ninguém perceber |
| O aviso "outra pessoa salvou antes" existe só nas tabelas de preço | Nos outros cadastros vale a última gravação |
| Ninguém troca a própria senha em Usuários | Encerraria a sessão, e a senha nova poderia se perder |
| O e-mail do usuário não muda depois de criado | Se saiu errado, desativa-se e cria-se outro |
| Ícone do site em `/favicon.ico` (não está em `decisoes.md`) | Faltava, e o navegador registrava erro |
| Botão de fechar dos diálogos com nome em português e área maior (não está em `decisoes.md`) | Estava em inglês e pequeno para o dedo |

## 6. O que mudou fora do código das telas

- **Banco da entrega:** a migration `20261216090000_funil_e_configuracao.sql` foi aplicada.
- **Dependência só de desenvolvimento:** `@electric-sql/pglite`, o Postgres em memória dos testes.
- **Dados de teste:** o banco está com 430 negociações, 86 cotações e 74 propostas, quase tudo dos meus
  testes. **Não rodei `npm run limpar-operacao`.**
- **Usuários:** continuam os dois de teste, ativos. Os que os testes criaram foram apagados.

## 7. Pendências

1. **Senha e acesso do vendedor de teste. Decisão sua.** O admin de teste pode trocar essa senha ou
   desativar o vendedor, e a senha que você vai entregar deixaria de valer. O `npm run seed` não
   conserta: ele mantém a conta que já existe. **Recomendo** que `npm run seed -- --recarregar` também
   devolva a senha, o papel, a base e o acesso dos dois usuários de teste. É uma mudança pequena no
   script.
2. **README (fase 7):** registrar que o admin de teste pode editar preços e que
   `npm run seed -- --recarregar` volta aos originais. Ensaiei em um banco em memória: ele desfaz as
   edições por completo. Se uma base criada depois estiver em uso, ele recusa e não altera nada. No banco
   da entrega, não rodei.
3. **Limpeza da operação:** antes de entregar, com a sua aprovação.
4. **Restante da fase 7:** Início, README, manual com imagens e acessos.
