# Como cotar na Atalaia

Do cliente à proposta em seis passos. Funciona igual no celular e no computador.

Abra https://motor-de-cotacoes-zeta.vercel.app. As pessoas e os telefones das imagens são fictícios.

1. [Entrar](#1-entrar)
2. [Cadastrar o cliente e o veículo](#2-cadastrar-o-cliente-e-o-veículo)
3. [Comparar os planos](#3-comparar-os-planos)
4. [Ajustar](#4-ajustar)
5. [Gerar e enviar a proposta](#5-gerar-e-enviar-a-proposta)
6. [Acompanhar no funil](#6-acompanhar-no-funil)

Para o administrador: [Configuração](#configuração-só-administrador).

## 1. Entrar

Use o e-mail e a senha que você recebeu.

<img src="manual/01-entrar.png" width="640" alt="Tela de entrada, com e-mail e senha">

Você cai no **Início**, com o que está aberto e o que saiu hoje. Toque em um número para abrir a lista
dele. Para começar uma venda, toque em **Nova negociação**.

<img src="manual/02-inicio.png" width="560" alt="Início no computador"> <img src="manual/02-inicio-celular.png" width="200" alt="Início no celular">

No celular, o menu fica embaixo. **Negociações** e **Cotações** estão em **Mais**.

## 2. Cadastrar o cliente e o veículo

Preencha nome e celular do cliente. Depois escolha o tipo, a marca, o modelo e o ano. Na lista, digite
parte do nome para achar mais rápido.

<img src="manual/03-nova-modelo.png" width="640" alt="Busca do modelo pela tabela FIPE">

O **valor FIPE** vem sozinho. Escolha o **estado onde o veículo circula**, porque é ele que define a
tabela de preços, e toque em **Salvar e cotar**.

<img src="manual/03-nova-fipe.png" width="640" alt="Formulário preenchido com o valor da FIPE">

**A FIPE não respondeu ou não tem o modelo?** Toque em **Preencher à mão** e digite o valor.

<img src="manual/03-nova-manual-celular.png" width="240" alt="Formulário preenchido à mão no celular">

Errou algum dado? Na negociação, toque em **Corrigir dados**.

## 3. Comparar os planos

Os planos aparecem lado a lado, com mensalidade, adesão, participação e serviços. Em negrito está o que
muda de um para o outro.

<img src="manual/04-cotar.png" width="640" alt="Planos Essencial e Principal lado a lado"> <img src="manual/04-cotar-celular.png" width="200" alt="Planos no celular">

**Nenhum plano apareceu?** A tela diz o motivo: valor acima do que a tabela cobre, veículo antigo demais
ou modelo sem cobertura. Dá para gravar a cotação assim mesmo, para o histórico, mas ela não gera
proposta.

## 4. Ajustar

1. Toque em **Escolher** no plano que o cliente quer.
2. Marque os **adicionais**. Cada um soma na mensalidade daquele plano.
3. Escolha o **cupom** de 5%, 10% ou 15%. Ele desconta da mensalidade de todos os planos, e não mexe na
   adesão.
4. Se combinou outra **adesão**, digite o valor. A de tabela continua guardada.

<img src="manual/05-ajustar.png" width="640" alt="Plano Principal escolhido, com adicional, cupom de 10% e adesão combinada">

O total fica à vista embaixo. Quando estiver certo, toque em **Gerar cotação**.

## 5. Gerar e enviar a proposta

A cotação ganha um número e **não muda mais**, nem se a tabela de preços mudar. Para mudar algo, volte à
negociação e gere outra.

<img src="manual/06-cotacao-gerada.png" width="640" alt="Cotação gerada, com os botões de envio">

- **Enviar no WhatsApp** abre a conversa com o cliente, com a mensagem e o link prontos. Você só confirma.
- **Copiar link** serve para mandar por outro meio.
- **Abrir proposta** mostra o que o cliente vai ver.

O cliente abre sem login. A proposta vale por **7 dias**, e o botão **Falar no WhatsApp** chama você.

<img src="manual/08-enviar-whatsapp-celular.png" width="240" alt="Botão de enviar no WhatsApp"> <img src="manual/07-proposta-celular.png" width="240" alt="Proposta aberta no celular do cliente">

## 6. Acompanhar no funil

Cada negociação está em uma etapa: **Novo lead, Cotação, Em negociação, Venda** ou **Perdida**. Gerar a
primeira cotação já leva de Novo lead para Cotação.

<img src="manual/09-funil.png" width="700" alt="Funil no computador, com as cinco etapas">

Para mudar de etapa, toque em **Mover** e escolha o destino. Em **Perdida**, diga o motivo. Moveu errado?
É só mover de volta.

<img src="manual/09-funil-celular.png" width="220" alt="Funil no celular, uma etapa por vez"> <img src="manual/10-mover-celular.png" width="220" alt="Escolha da etapa"> <img src="manual/10-perdida-celular.png" width="220" alt="Escolha do motivo da perda">

## Configuração (só administrador)

O administrador vê as negociações de todos e tem o menu **Configuração**. O que ele salva vale na próxima
cotação. As já geradas não mudam.

<img src="manual/11-configuracao.png" width="640" alt="Cadastros da Configuração">

**Mudar um preço.** Em **Tabelas de preço**, abra a tabela da regional e mude o valor na faixa. Para um
reajuste com data marcada, use **Duplicar para nova vigência**: a tabela nova entra sozinha no dia.

<img src="manual/12-tabela-de-preco.png" width="640" alt="Faixas de uma tabela de preço">

**Mudar um adicional.** Deixe marcado **Aplicar este preço nos planos**. Sem isso, a cotação continua
cobrando o preço antigo.

<img src="manual/13-adicional.png" width="640" alt="Edição do preço de um adicional">

**Mudar o que um plano inclui.** Em **Planos**, escolha a regional e edite a lista. Cada regional tem a
sua.

**Dar acesso a alguém.** Em **Usuários**, toque em **Novo usuário**. O sistema mostra a senha **uma vez**:
copie e repasse. Quem saiu da equipe se desativa, para o histórico continuar com o nome.
