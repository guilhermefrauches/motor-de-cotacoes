# Decisões do projeto

Pontos em que o playbook deixa margem de interpretação e o que foi decidido em cada um.

## Motor de cálculo

1. **Formato do erro.** Nenhum caso de conferência traz um erro de exemplo. O motor devolve
   `{ status: "erro", codigo }`, com os códigos do playbook. O texto que o vendedor lê fica separado,
   em `src/lib/motor/mensagens.ts`.

2. **Resultado simples e detalhado.** Por padrão, o resultado tem exatamente o formato do `esperado`
   dos casos de conferência. Com a opção `detalhado`, cada plano traz também o nome, os serviços em
   texto e os adicionais oferecidos, que a tela e o retrato da cotação (R26) usam. Os números são os
   mesmos nos dois.

3. **O que é entrada inválida.** Além do cupom diferente de 5, 10 ou 15 (R22), também são
   `entrada_invalida`: data inexistente ou fora do formato, tipo de veículo desconhecido, ano não
   inteiro, e valor FIPE ou adesão combinada negativos ou com fração de centavo. Cupom `0` é
   inválido; para cotar sem cupom, o campo vai vazio.

4. **Veículo sem preço vence o plano escolhido.** Se o veículo está fora da tabela, a resposta é o
   motivo, mesmo que o plano pedido também não esteja disponível. É a informação útil para o
   vendedor, e a que precisa ser gravada.

5. **Adicionais que se excluem.** O conflito vale nos dois sentidos, mesmo que esteja cadastrado em
   um só dos adicionais, e em qualquer plano exibido, não só no escolhido. Marcações em planos que
   não aparecem na cotação são ignoradas.

6. **Campos de "fora da tabela".** `teto_centavos` só vem preenchido no motivo `acima_do_teto`, e
   `cobre_desde` só em `ano_nao_coberto`. Nos outros motivos ficam vazios, como nos casos P06 e P09.

### Consequências da tabela ser editável

- **O teto é calculado a partir das faixas** (o maior `fipe_ate_centavos` da categoria), em vez de
  lido do campo `teto_centavos`. Hoje os dois são iguais em todas as tabelas; o cálculo evita que
  fiquem diferentes quando o administrador editar uma faixa.
- **Valor em um intervalo sem faixa**, abaixo do teto, sai como fora da tabela com motivo
  `sem_faixa`. Hoje não existe nenhum intervalo assim.

## Banco, seed e acesso

1. **O admin vê e edita as negociações de todos.** O vendedor só alcança as dele.
2. **O cliente fica dentro da negociação**, sem cadastro separado, porque o fluxo não pede um.
3. **Uma negociação pode ter várias cotações.** Como a cotação não muda, refazer gera outra.
4. **O número da cotação pode pular.** Uma gravação que falha pode consumir um número. O teste de
   acesso (`npm run rls`) também consome alguns, porque grava cotações e desfaz.
5. **Proposta vencida continua abrindo**, com aviso de vencida e o botão do WhatsApp.
6. **Veículo fora da tabela é gravado sem link público.** O motivo aparece só para o vendedor.
7. **É preciso escolher um plano para gerar a cotação.** A proposta mostra todos os planos lado a lado
   e destaca o escolhido.
8. **O vendedor cota sempre pela base do perfil.** O admin escolhe a base.
9. **Item da configuração em uso não pode ser apagado.** O banco impede e a tela explica.
10. **O seed grava direto no Postgres, em uma transação.** Se algo falhar, nada fica pela metade.

### Voltar ao original

- **`npm run seed -- --recarregar` desfaz tudo o que o admin de teste pode mexer:** a configuração e,
  nos dois usuários de teste, nome, senha, papel, base, WhatsApp e acesso. Quem avalia recebe esse admin
  e poderia, sem querer, trancar o outro login.
- **Sem `--recarregar`, nada é desfeito.** O seed comum nunca troca a senha de quem já existe.
- **Recusa se uma base criada depois tiver negociações ou outros usuários.** A configuração fica como
  estava, mas os dois acessos de teste voltam mesmo assim.

### Faixas de preço

- **O banco impede faixas sobrepostas** na mesma tabela e categoria, com uma restrição de exclusão
  (`btree_gist`).
- **Consequência para a tela de edição:** a tabela de preços deve ser salva inteira, em uma transação.
  Ao mover o limite entre duas faixas, salvar uma de cada vez criaria uma sobreposição passageira e o
  banco recusaria.

### Cotação e acesso

- **Só o servidor grava cotações**, pela função `gravar_cotacao`. O navegador não tem permissão de
  escrita, senão um vendedor poderia gravar uma cotação com preço inventado.
- **A cotação não muda nem com a chave de serviço.** Um trigger recusa alterar, apagar e truncar.
- **Quem vê a negociação vê as cotações dela**, inclusive as feitas pelo admin em nome do vendedor.
- **Usuário desativado perde o acesso na hora**, mesmo com a sessão aberta.
- **O teste de acesso roda em uma transação desfeita no final.** Uma cotação de teste gravada de
  verdade nunca mais poderia ser apagada.

### Limpeza antes da entrega

- **`npm run limpar-operacao`** apaga propostas, cotações e negociações e volta a numeração para 1. Não
  toca na configuração nem nos usuários. Existe porque os testes gravam no mesmo banco da entrega, e
  cotação gravada não pode ser apagada pelo sistema.
- **É a única exceção à trava de cotações.** O script desliga o trigger, apaga e religa, em uma só
  transação, e exige a `DATABASE_URL` (dono do banco) e uma confirmação digitada. O app não tem esse
  acesso.

## Aplicativo

- **Proposta inexistente responde HTTP 200**, com a página "não encontrada" e `noindex`. O Next envia a
  casca da página antes de consultar o banco, então o código 404 não é mais possível. Buscadores não
  indexam a página.
- **O cookie de sessão é fechado para o JavaScript da página** (`httpOnly`) e só trafega em HTTPS na
  produção. Por isso todo acesso ao banco com login passa pelo servidor.
- **O `proxy.ts` só redireciona quem não tem sessão.** Quem confere perfil e situação do usuário é o
  servidor, a cada página e a cada ação, e o banco confere de novo com RLS.
- **As funções rodam em São Paulo (`gru1`)**, a mesma região do banco.

### Negociação

- **A busca na FIPE sai do navegador**, porque o limite de 500 chamadas por dia é por IP. O resultado fica
  guardado por um dia, então repetir um veículo não gasta cota.
- **Se a FIPE falhar, o formulário passa para o modo manual** sem perder o que já foi escolhido. Marca e
  modelo têm sugestões das nossas listas, porque um nome escrito diferente viraria "sem plano".
- **O ano é obrigatório.** Sem ele o motor não confere o ano mínimo (R9), e o vendedor prometeria um
  plano que o veículo não tem.
- **A placa é opcional**: carro novo ainda não tem.
- **A base não muda depois de criada**, e a do vendedor é sempre a do perfil, conferida no servidor.
- **Negociação de outro vendedor aparece como "não encontrada"**, para não confirmar que ela existe.

### Cotação na tela

- **A tela recalcula no navegador com o mesmo motor do servidor**, sem esperar a rede. O catálogo vai
  recortado: só a tabela da regional e a marca do veículo.
- **Adicionais que não vão juntos são trocados**, com aviso, em vez de mostrar o erro da R21 depois.
- **Com um plano só, ele já vem escolhido.**
- **O que muda entre os planos aparece em negrito.** Uma etiqueta "só neste plano" faria uma cobertura
  menor parecer vantagem.
- **Os ajustes não ficam salvos antes de gerar.** A tela avisa ao sair.

### Gerar a cotação

- **O servidor refaz a conta com os dados do banco.** Do navegador só valem as escolhas: plano,
  adicionais, cupom e adesão combinada.
- **Se o total do servidor for diferente do da tela, nada é gravado.** A tela se atualiza e pede para
  conferir, porque o vendedor pode já ter dito o preço ao cliente.
- **Erro de cadastro não vira cotação.** Só veículo fora da tabela é gravado sem preço, como pede a R26.
- **O retrato guarda nomes e textos**, não só códigos. Renomear um plano não muda cotação antiga.
- **A numeração pode pular.** A sequência do banco não volta atrás quando uma gravação falha.

### Proposta pública

- **A página monta um objeto novo só com o que o cliente pode ver.** Contato do cliente, base, tabela,
  ids e adicionais não contratados ficam de fora, inclusive do código da página.
- **O link tem 128 bits aleatórios** e não usa o número da cotação, que daria para adivinhar.
- **Todos os planos aparecem**, com o escolhido em destaque.
- **Proposta vencida continua abrindo**, com aviso no topo e botão para pedir outra. Na tela do vendedor,
  o envio dá lugar a "Cotar de novo".
- **O WhatsApp da proposta é o do vendedor da negociação**, lido na hora. Se ele trocar de número, os
  links antigos continuam levando à pessoa certa.
- **"Enviada" quer dizer que o WhatsApp foi aberto** com a mensagem pronta. Não há como saber se a
  pessoa apertou enviar.
- **O rodapé avisa que a marca é fictícia**, porque o link é público.

### Ícones

- **Só `lucide-react`**, o padrão do shadcn/ui. O símbolo da marca é a única exceção, por ser logo.
- **Nenhum emoji** na interface, na proposta ou nas mensagens do sistema.
- **Traço 1.75**, definido uma vez em `globals.css`. Tamanho de 16 px no texto, 20 px em botões e menu e
  24 px em destaques.
- **A cor é a do texto em volta.** Âmbar só no plano escolhido e em destaques da marca.
- **Botão só com ícone leva `aria-label`**; ícone decorativo leva `aria-hidden`.
- **Com moderação:** menu, botões de ação, status e serviços da proposta.

## Início

- **É a primeira tela depois do login**, com o que o dia pede: criar negociação, ver o que está aberto e
  o que já saiu hoje. O vendedor vê os números dele; o admin, os de todos.
- **"Hoje" é o dia de Brasília.** O servidor roda em outro fuso e viraria o dia às 21h.
- **Vendas aparecem no total, não no dia.** O sistema não guarda quando a negociação virou venda, e
  usar a data da última mudança daria um número errado.
- **Cada número abre a lista dele.** No celular, o funil já abre na etapa tocada.
- **No celular, a barra tem Início, Nova, Funil e Mais.** Negociações e Cotações ficam em "Mais".

## Funil

- **Mover é um botão, não arrastar.** Funciona igual no celular, no computador e pelo teclado.
- **Perdida exige o motivo.** A regra está na tela, no servidor e no banco. Sair de Perdida apaga o
  motivo.
- **Qualquer etapa pode ser desfeita**, inclusive Venda e Perdida, porque toque errado acontece.
- **Gerar a primeira cotação move de "Novo lead" para "Cotação".** Cotar de novo não mexe na etapa.
- **Os filtros ficam no endereço**, então voltar e recarregar mantêm o que estava na tela.
- **O menu do celular mostra até quatro itens.** Se houver mais, os menos usados vão para "Mais".

## Leitura dos preços

- **O catálogo é lido em uma consulta só** (`ler_catalogo`). Em 17 consultas, uma gravação do admin no
  meio da leitura poderia misturar preços antigos e novos em uma cotação que não muda mais.
- **Gerar cotação também recusa se um serviço ou adicional mudou** com a tela aberta, e não só o preço.
  A proposta nunca sai diferente do que o vendedor viu.

## Configuração

- **Três barreiras para cada tela e cada ação:** o servidor confere o admin, a gravação usa a sessão da
  própria pessoa e o RLS confere no banco. O item escondido do menu é só conveniência.
- **O vendedor recebe "não encontrada"**, e não "sem permissão".
- **Cada cadastro salva inteiro ou não salva**, por uma função no banco.
- **Mover um estado de regional é uma gravação só.** A tela diz de onde ele sai antes de salvar.
- **Item em uso não oferece o botão de excluir.** A tela diz quem usa.
- **Dois cadastros do mesmo tipo não podem ter o mesmo nome**, sem diferença de acento ou maiúscula.
- **Categorias e listas de veículos continuam só importadas**, como o playbook permite.

### Tabelas de preço

- **Dá para editar a tabela que está valendo**, com aviso. Para reajuste com data marcada, a tela sugere
  duplicar para uma nova vigência.
- **O limite entre duas faixas se mexe em um lugar só:** ao mudar o fim de uma, o início da seguinte
  acompanha.
- **Faixas sobrepostas impedem de salvar. Vão entre faixas e faixa sem mensalidade só avisam**, porque
  as regras permitem.
- **Duas pessoas na mesma tabela:** quem salva depois, com a tela antiga, é avisado e não apaga o
  trabalho da outra.
- **Tabela que já começou a valer não se exclui.** Encerra-se pela data final.
- **A regional e a lista de veículos só se escolhem ao criar a tabela.**

### Adicionais e planos

- **Mudar o preço de um adicional já vem com "Aplicar este preço nos planos" marcado.** A cotação cobra
  o preço que está na composição do plano. Sem isso, o admin mudaria o preço e nada mudaria na venda. A
  tela diz em quantas combinações o preço muda; desmarcado, diz o que a cotação continua cobrando.
- **Conflito entre adicionais se marca em um dos dois e vale nos dois.**
- **A composição é por regional, com "Copiar de outra regional".** Repetir 21 serviços à mão daria erro.
- **Serviços se ordenam por botões, não arrastando.** Funciona no celular e no teclado.
- **Para parar de vender um plano, desmarcam-se as regionais.** Plano com preço nas tabelas não se
  exclui nem muda de tipo de veículo.
- **Plano novo só aparece na cotação depois de ter preço em uma tabela.** A lista e a tela avisam.
- **Nos cadastros fora das tabelas de preço, vale a última gravação.** O aviso de que outra pessoa salvou
  antes existe só nas tabelas, onde o erro custaria mais.

### Usuários

- **O sistema gera a senha e mostra uma vez**, ao criar e ao trocar. Não há envio de e-mail configurado,
  então o admin repassa.
- **A chave secreta só cria a conta, troca a senha e lê os e-mails.** Nome, perfil e base são gravados
  com a sessão do admin, sob RLS. Se essa parte falhar, o login criado é desfeito.
- **Usuário não se exclui, se desativa.** O acesso cai na hora e o histórico continua com o nome.
- **Trocar a senha não derruba na hora quem já está dentro:** o acesso aberto dura até uma hora. Para
  cortar já, desativa-se o usuário.
- **Ninguém tira o próprio acesso nem troca a própria senha por esta tela.** Trocar a própria encerra a
  sessão, e a senha nova poderia se perder. Outro admin faz isso.
- **O e-mail não muda depois de criado.** Se saiu errado, desativa-se e cria-se outro.
- **Mudar a base de um vendedor vale para as novas negociações.** As que existem ficam na base em que
  nasceram.
