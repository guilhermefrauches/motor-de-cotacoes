DECISÕES PRINCIPAIS
- O cálculo é uma função pura, usada na tela e refeita no servidor ao gerar. Adulterar o total no navegador não grava nada.
- A cotação é um retrato que o banco não deixa alterar. Se o preço mudar com a tela aberta, o vendedor é avisado antes de gerar.
- O vendedor só vê as negociações dele; o administrador vê todas e edita a Configuração. A regra vale na tela, no servidor e no banco (RLS).
- Pensado para quem vende: celular primeiro, todos os erros do formulário de uma vez, motivo de "sem plano" em linguagem de vendedor, proposta pronta para o WhatsApp. No funil, mover é um botão (funciona igual no celular e no computador), e Perdida pede o motivo.
- A FIPE é chamada do navegador, para cada vendedor usar a própria cota; se falhar, dá para preencher à mão, com sugestões da lista de veículos.
- O que o administrador edita vale na próxima cotação; as já geradas não mudam.
- Marca criada: Atalaia, torre de vigia que avisa antes.

O QUE FICOU DE FORA
- Edição das listas de veículos (o enunciado permite só importar).
- E-mail automático: o administrador gera a senha e repassa.
- Cadastro de cliente separado e transferência de negociação entre vendedores.

LIMITAÇÕES CONHECIDAS
- O app cota sempre com a data de hoje; casos com data passada, como o P08, são conferidos pelo motor (npm run conferir), não pela tela.
- Van e caminhão não têm preço nos dados: o sistema explica o motivo.
- O Início mostra vendas no total, porque a data da venda não é guardada.
- Trocar a senha de alguém não derruba na hora a sessão aberta; desativar derruba.
- O administrador de teste altera preços de verdade. "npm run seed -- --recarregar" restaura tudo (ver README).

COMO USEI A IA
Feito com o Claude Code, coautor dos commits. Em cada fase, a IA propôs um plano, eu revisei e decidi os pontos em aberto antes do código, e ela entregou um relatório. Uma segunda IA revisou cada plano e relatório. Em docs/revisao/ estão os relatórios das fases 1, 2, 3, 5-6 e 7 e os planos das fases 2, 3 e 5-6 (a proposta, fase 4, entrou na 3). As decisões estão em docs/decisoes.md.
Para confiar no cálculo: quebramos regras de propósito, e nenhum dos 10 casos de conferência acusou, só os testes extras que escrevemos. Na auditoria final, comparamos o motor com uma segunda implementação das regras do playbook, sem código em comum (script avulso, fora do repositório): 60.000 cotações, 16.092 nomes de veículos, 0 diferenças. Há também testes de acesso indevido no banco e de ponta a ponta no site publicado.
