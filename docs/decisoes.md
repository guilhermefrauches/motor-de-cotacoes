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
