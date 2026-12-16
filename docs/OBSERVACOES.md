DECISÕES PRINCIPAIS
- O cálculo é uma função pura, usada na tela e refeita no servidor ao gerar. Adulterar o total no navegador não grava nada.
- A cotação é um retrato que o banco não deixa alterar. Se o preço mudar com a tela do vendedor aberta, ele é avisado antes de gerar.
- O vendedor só vê as negociações dele; o administrador vê todas e edita a Configuração. A regra vale na tela, no servidor e no banco (RLS).
- Pensado para quem vende: celular primeiro, todos os erros do formulário de uma vez, motivo de "sem plano" em linguagem de vendedor, proposta pronta para o WhatsApp. No funil, mover é um botão, e Perdida pede o motivo.
- A FIPE é chamada do navegador, para cada vendedor usar a própria cota; se recusar, dá para preencher à mão.
- Marca criada: Atalaia, torre de vigia que avisa antes.

O QUE FICOU DE FORA
- Edição das listas de veículos (o enunciado permite só importar).
- E-mail automático: o administrador gera a senha e repassa.
- Cadastro de cliente separado e transferência de negociação entre vendedores.

LIMITAÇÕES CONHECIDAS
- Van e caminhão não têm preço nos dados: o sistema explica o motivo.
- O Início mostra vendas no total, porque a data da venda não é guardada.
- Trocar a senha de alguém não derruba na hora a sessão aberta; desativar derruba.
- O administrador de teste altera preços de verdade. "npm run seed -- --recarregar" restaura tudo (veja o README).

COMO USEI A IA
Construído com o Claude Code, coautor dos commits. Em cada fase, a IA propôs um plano, eu revisei e decidi os pontos em aberto antes do código, e ela entregou um relatório. Usei uma segunda IA como revisora independente de cada plano e relatório. Planos e relatórios estão em docs/revisao/, e as decisões em docs/decisoes.md. Para saber se os testes pegam erro, quebramos regras do cálculo de propósito: nenhum dos 10 casos de conferência acusou, só os testes extras que escrevemos. Há também testes de acesso indevido no banco e de ponta a ponta no site publicado.
