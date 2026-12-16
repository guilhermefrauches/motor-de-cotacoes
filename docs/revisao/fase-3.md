# Fase 3: do login à proposta no ar — relatório de revisão

Data: 15/12/2026. Publicado em https://motor-de-cotacoes-zeta.vercel.app, commit `068d586`.
Este relatório não foi commitado.

**O critério da fase foi cumprido:** no site publicado, em tela de celular, o vendedor de teste entra,
cria a negociação, cota, ajusta, gera a cotação, e a proposta abre pelo link sem login.

## 1. Resumo dos testes

| Verificação | Onde | Resultado |
|---|---|---|
| `npm test` | Local, sem banco | 183 de 183 (eram 110 na fase 2) |
| `npm run typecheck` e `npm run lint` | Local | Sem avisos |
| `npm run conferir` | Supabase | 10 de 10 casos |
| `npm run rls` | Supabase | 31 de 31 OK |
| Navegador, build de produção | Local | 125 de 125 |
| Navegador, os mesmos testes | **Site publicado** | 125 de 125 |

Os testes de navegador rodam no Chrome, por script, e ficam fora do repositório.

| Roteiro | Verificações | O que cobre |
|---|---|---|
| Acesso | 17 | Rotas fechadas, senha errada, usuário desativado, sair, cookie fechado |
| Negociação | 33 | Cadastro pela FIPE, FIPE fora do ar, correção, aviso ao sair, acesso de outro vendedor |
| Cotação | 26 | Valores ao centavo, ajustes, cada motivo sem preço, três larguras |
| Geração | 21 | Adulteração, preço que muda com a tela aberta, retrato, histórico |
| Proposta | 28 | Documento, dados omitidos, vencida, link errado, WhatsApp, PDF |

Larguras conferidas sem rolagem lateral: 360, 390 e 1280 px na cotação e na proposta; as demais
telas, em 360.

## 2. Teste de adulteração

Alterei no caminho a requisição de "Gerar cotação". **Nada foi gravado em nenhum caso.**

| O que foi trocado | Resposta |
|---|---|
| Total da tela por um valor menor | Recusa e pede para conferir os preços |
| Cupom de 90% | Recusa |
| Cupom de 90% com o total ajustado para combinar | Recusa: dados inválidos |
| Adesão negativa | Recusa |
| Nenhum plano escolhido | Recusa |
| Negociação de outro vendedor | "Não existe mais ou é de outro vendedor" |

## 3. Chave secreta

- **Pacote do navegador:** 34 arquivos, nenhuma ocorrência da chave, da senha do banco, das senhas de
  teste ou dos nomes dessas variáveis.
- **HTML da proposta:** sem a chave, o celular e o e-mail do cliente, a base, a tabela, os ids e os
  adicionais não contratados.
- **Histórico do Git:** varrido a cada commit, sem segredos.

## 4. O que os testes mostraram e foi corrigido

- O estado de circulação só era cobrado depois de o resto estar certo. Agora todos os erros aparecem
  juntos.
- No preenchimento manual, Enter escolhia o texto digitado em vez da marca da lista. A lista vem antes.
- A etiqueta "Só no Essencial" fazia uma cobertura menor parecer vantagem. Virou negrito, com a legenda
  "o que muda de um plano para o outro".
- Na proposta em 360 px, o preço não cabia na primeira tela. Agora cabe.
- O PDF tinha uma segunda página quase vazia. Nesse exemplo, com dois planos, cabe em uma.

O commit 5 (`56b7442`) subiu com uma verificação de navegador falhando. O erro era do teste, não do
app, mas só confirmei depois do envio. Desde então, o commit só sai se os testes de navegador passarem.

## 5. Decisões novas

Todas estão em `docs/decisoes.md`. As que mais mudam o uso:

- **O ano do modelo é obrigatório.** Sem ele, o ano mínimo da marca (R9) não seria conferido.
- **Adicionais que não vão juntos são trocados, com aviso**, em vez de mostrar erro depois. Hoje nenhum
  adicional dos dados tem conflito, então só os testes automáticos passam por esse caminho.
- **Com um plano só, ele já vem escolhido**, como acontece com as motos.
- **"Enviada" quer dizer que o WhatsApp foi aberto** com a mensagem pronta. Não há como saber se a
  pessoa apertou enviar.
- **Proposta vencida continua abrindo**, com aviso e botão para pedir outra.

## 6. O que não foi testado

- **Celular de verdade.** As larguras foram simuladas no Chrome. Falta abrir em um iPhone e em um Android.
- **Conversa real no WhatsApp.** Conferi o número e a mensagem do link, mas não enviei nada.
- **Outros navegadores**, como Safari e Firefox.

## 7. Pendências

1. **Limpar os dados de teste antes da entrega.** O banco tem 81 negociações e 25 cotações, todas de
   teste. `npm run limpar-operacao` apaga tudo e volta a numeração para 1. Só rodo com a sua aprovação.
2. **Funil (fase 5).** A etapa já aparece e muda para "Cotação" ao gerar, mas ainda não dá para mover.
3. **Configuração (fase 6).** É exigência do playbook e é a maior parte do que falta.
4. **Início, README, manual com imagens e acessos de teste (fase 7).**

## 8. O que conferir agora

1. No celular, entre como vendedor, crie uma negociação com um carro que você conheça e gere a cotação.
2. Toque em "Enviar no WhatsApp" usando o seu próprio número como o do cliente.
3. Abra o link recebido e toque em "Falar no WhatsApp": a conversa precisa abrir com o seu número.
