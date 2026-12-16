# Fase 7: entrega — relatório de revisão

Data: 16/12/2026. Publicado em https://motor-de-cotacoes-zeta.vercel.app, commit `184c92b`.
Este relatório foi commitado depois, junto com a versão final das observações.

**O sistema está pronto para entregar.** O banco está limpo, com os preços originais, e os dois acessos de
teste entram no site publicado. Falta só o que depende de você (seção 5).

## 1. O que entrou

| Commit | O quê |
|---|---|
| `cc84e63` | Relatório das fases 5 e 6 |
| `0d637f5` | `npm run seed -- --recarregar` também restaura os dois usuários de teste |
| `ddbd4c6` | Início, com o resumo do dia e atalhos |
| `1ba0fa6` | README |
| `99d42ba` | Manual, com 19 imagens tiradas do site publicado |
| `184c92b` | Observações da entrega, com 1.742 caracteres |

**Restauração dos acessos.** Testei no banco em memória e no banco real. No real, troquei as duas senhas,
desativei o vendedor, apaguei o WhatsApp dele e o passei para uma base nova. Depois do comando, os dois
entraram com as senhas do `.env.local` e os perfis ficaram iguais aos de antes. O comando também devolve o
nome, que você não tinha pedido.

**Início.** Os números foram comparados com o banco, para o vendedor e para o admin.

## 2. Sequência final

| Passo | Resultado |
|---|---|
| a) `npm test` | 232 de 232 |
| a) `npm run typecheck` e `npm run lint` | Sem avisos |
| a) Navegador, **no site publicado** | 410 de 410 |
| a) `npm run rls` | 38 de 38 |
| b) `npm run limpar-operacao`, uma vez | Apagou 508 negociações, 117 cotações e 102 propostas. A próxima cotação é a nº 1 |
| c) `npm run seed -- --recarregar` | Configuração recarregada: 6 tabelas, 298 faixas. Admin e vendedor restaurados |
| d) `npm run conferir` | **10 de 10** |
| d) Entrar no site como vendedor e como admin | Os dois entram. Início com tudo em zero |

Depois do passo d, não rodei mais `rls` nem teste que grave no banco.

## 3. O que saiu do previsto

- **Um commit saiu cedo demais.** O `ddbd4c6` foi enviado com um roteiro de navegador ainda vermelho,
  contra a regra de só commitar com tudo verde. O erro era do roteiro, que esperava a lista de negociações
  logo depois do login, e agora a primeira tela é o Início. Corrigi o roteiro, sem mudar o código do app, e
  ele passou 33 de 33 no local e no site.
- **No passo a, o roteiro da proposta falhou na primeira vez.** Ele pegou a vendedora fictícia do manual em
  vez do vendedor de teste. Corrigi o roteiro e passou 28 de 28. A limpeza só rodou depois disso.
- **Vendedora fictícia.** Criei "Vendedora Exemplo" para as imagens não mostrarem centenas de negociações
  de teste. Apaguei a conta entre os passos b e c, porque antes ela tinha cotações e o banco não deixava.
  Restaram só os dois usuários de teste.

## 4. Checklist da seção 9 do playbook

- [x] **O app abre numa aba anônima, sem nada instalado.** Aberto em sessão nova, depois da limpeza: pede o
      login.
- [x] **O login de teste que você mandou entra.** Os dois entram com o que está no `.env.local`. Confira se
      é o mesmo que você vai enviar.
- [x] **O repositório é público e os commits têm o Claude ou o Codex como autor ou coautor.** Público, e os
      37 commits têm o Claude como coautor.
- [x] **Nenhuma chave secreta no código.** Nada encontrado nos arquivos do Git nem nos 48 arquivos que vão
      para o navegador. Só o `.env.example`, vazio, está no Git.
- [x] **Sem login, ninguém vê nem muda a Configuração.** As rotas levam ao login, e as chamadas diretas
      foram recusadas. Vendedor também não entra.
- [x] **As tabelas estão carregadas: dá pra cotar assim que abrir.** As 5 regionais têm tabela valendo hoje.
- [x] **Os 10 casos de conferência batem ao centavo.** Com os preços que estão no banco da entrega.
- [x] **Dá pra ir do cliente até a proposta, sem travar, e a negociação aparece no funil.** Testado no site
      publicado no passo a, antes da limpeza.
- [x] **Todo botão faz alguma coisa.** Nenhum botão sem ação conhecido. Os roteiros usam os principais de
      cada tela, mas não há um teste que clique em todos.
- [x] **A proposta abre sem login e funciona no celular.** Testada em 360 px no site publicado.
- [x] **O README explica como rodar o projeto.** Não refiz a instalação do zero em outra máquina nem em um
      Supabase novo.
- [ ] **O manual de como cotar está no link enviado.** O manual está pronto e público; falta você enviar:
      https://github.com/guilhermefrauches/motor-de-cotacoes/blob/main/docs/MANUAL.md

## 5. Falta você

1. **Enviar a entrega** até quinta, 17/12, às 19h: link do app, repositório, manual, os dois acessos e o
   texto de `docs/OBSERVACOES.md`.
2. **Conferir o WhatsApp dos usuários de teste.** O número do `.env.local` fica no botão "Falar no WhatsApp"
   das propostas. Quem avaliar vai abrir uma conversa com ele. Se for pessoal e você não quiser isso, troque
   no arquivo e rode `npm run seed -- --recarregar`.
3. **Decidir sobre o commit deste relatório.**

Se quem avaliar mexer nos preços ou nos acessos, `npm run seed -- --recarregar` volta tudo ao original.
