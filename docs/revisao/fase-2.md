# Fase 2: banco, seed e RLS — relatório de revisão

Data: 15/12/2026. As migrations e o seed foram aplicados no projeto do Supabase (Postgres 17), que
estava vazio. Nada foi enviado ao GitHub.

## 1. Resumo dos testes

| Verificação | Onde | Resultado |
|---|---|---|
| `npm test` | Local, sem banco | 110 de 110, em 393 ms |
| `npm run conferir` | Supabase | 10 de 10 casos |
| `npm run rls` | Supabase | 31 de 31 OK |
| `npm run typecheck` e `npm run lint` | Local | Sem avisos |
| `npm run build` | Local | Conclui |

São 14 testes novos no `npm test`:

| Teste | Qtd. | O que cobre |
|---|---|---|
| reconstrói o dados.json inteiro | 1 | Nenhum campo se perde entre o arquivo, o banco e o motor |
| conflito cadastrado em um só adicional aparece nos dois | 1 | R21, par único no banco |
| P01 a P10 com leitura cortada em 100 linhas | 10 | Paginação e ordem das linhas |
| lê só a marca pedida | 1 | Filtro das listas de veículos |
| falha em vez de cotar com leitura incompleta | 1 | Nunca cotar com preço faltando |

**Os testes de acesso pegam furos?** Sim. Num Postgres local descartável, abri quatro furos, um por
vez: policy que mostra tudo, trigger desligado, proposta aberta ao anônimo e `gravar_cotacao`
liberada ao navegador. O script acusou todos. Nada disso foi feito no Supabase.

**Sobras no Supabase depois dos testes:** nenhuma. Há 2 usuários e 2 perfis (os de teste), zero
negociações, zero cotações e nenhuma tabela sem RLS.

## 2. Saída do `npm run conferir`

Usa o caminho do app: chave pública, login do vendedor e RLS. Os 10 casos levam cerca de 2 segundos.

```text
OK     P01 Carro nacional em SP: Essencial e Principal, participação de 7% da FIPE
OK     P02 Carro no Paraná exatamente em R$ 15.000,00: a borda de cima da 1ª faixa ainda é dela
OK     P03 Importado na Bahia: só o Principal aparece
OK     P04 Caminhonete no Rio Grande do Sul, pela família do modelo na lista
OK     P05 Moto em Pernambuco: plano Motocicleta, participação fixa
OK     P06 Importado acima do teto em SP: sem preço, grava como fora da tabela
OK     P07 Goiás com adicionais marcados no Essencial: somam na mensalidade final, não na original
OK     P08 Importado em SP numa data antiga: vale a tabela que estava vigente naquele dia
OK     P09 Modelo que não está em lista nenhuma: sem plano disponível
OK     P10 Carro no Pará com cupom de 10%: desconto só na mensalidade, meio centavo pra cima

10 de 10 casos batem com o banco.
```

## 3. Saída do `npm run rls`

```text
Policies, direto no Postgres (tudo desfeito no final)

OK     Configuração e preços  anônimo     nada
OK     Configuração e preços  vendedor A  só lê
OK     Configuração e preços  vendedor B  só lê
OK     Configuração e preços  admin       lê e escreve
OK     Categorias e listas    anônimo     nada
OK     Categorias e listas    vendedor A  só lê
OK     Categorias e listas    vendedor B  só lê
OK     Categorias e listas    admin       só lê
OK     Perfis                 anônimo     nada
OK     Perfis                 vendedor A  lê o próprio
OK     Perfis                 vendedor B  lê o próprio
OK     Perfis                 admin       lê todos e edita
OK     Negociações            anônimo     nada
OK     Negociações            vendedor A  lê, cria e edita as suas
OK     Negociações            vendedor B  lê, cria e edita as suas
OK     Negociações            admin       lê e edita todas
OK     Cotações               anônimo     nada
OK     Cotações               vendedor A  lê as suas
OK     Cotações               vendedor B  lê as suas
OK     Cotações               admin       lê todas
OK     Propostas              anônimo     nada
OK     Propostas              vendedor A  lê as suas
OK     Propostas              vendedor B  lê as suas
OK     Propostas              admin       lê todas
OK     Tudo                   desativado  só o próprio perfil
OK     Cotações               servidor    grava só pela função
OK     Cotações               dono        imutável até para o dono do banco

API do Supabase, com a chave pública

OK     Tabelas                anônimo     nada
OK     Cadastro público       anônimo     desligado
OK     Login e leitura        vendedor    entra, lê e não grava cotação direto
OK     Login e leitura        admin       entra, lê e não grava cotação direto

31 de 31 OK
```

Cada linha reúne várias tentativas. Em "Configuração e preços", por exemplo, são ler, criar, editar
e apagar em cada uma das 14 tabelas.

## 4. Arquivos

```text
.
├── .env.example                     (novo, sem valores)
├── .gitignore                       (libera só o .env.example; .env.local segue ignorado)
├── package.json                     (scripts db:migrar, seed, conferir e rls)
├── docs/decisoes.md                 (seção "Banco, seed e acesso")
├── scripts/
│   ├── migrar.ts                    aplica as migrations que faltam
│   ├── seed.ts                      carrega o dados.json e cria os usuários de teste
│   ├── conferir.ts                  10 casos com o catálogo do Supabase
│   ├── rls.ts                       acesso por perfil
│   └── lib/
│       ├── ambiente.ts              lê o .env.local sem expor valores em erros
│       ├── banco.ts                 conexão e transação
│       ├── dados.ts                 converte o dados.json em linhas
│       ├── migrar.ts
│       ├── rls.ts
│       └── semear.ts
├── src/lib/
│   ├── catalogo/
│   │   ├── carregar.ts              lê do Supabase, com paginação
│   │   ├── index.ts
│   │   ├── linhas.ts                tipos das linhas do banco
│   │   └── montar.ts                linhas do banco para o Catalogo do motor
│   └── motor/tipos.ts               (campo opcional `descricao` em Servico)
├── supabase/migrations/
│   ├── 20261215120000_configuracao_precos_veiculos.sql
│   ├── 20261215120100_negociacoes_cotacoes_propostas.sql
│   └── 20261215120200_rls.sql
└── tests/catalogo.test.ts
```

Dependências novas: `@supabase/supabase-js` no app; `pg`, `@types/pg` e `tsx` só para os scripts.

Commits locais:

```text
2c13fef test(db): acesso por perfil e conferência com o banco
b254669 feat(catalogo): adaptador do banco para o motor
d907aad feat(seed): carga do dados.json e usuários de teste
ea554f3 feat(db): RLS por perfil
928ee10 feat(db): negociações, cotações imutáveis e propostas
64cf56c feat(db): schema da configuração, preços e veículos
```

Os 6 commits foram refeitos uma vez antes de qualquer push: a primeira versão do último entrou com um
teste falhando. Veja a primeira decisão da seção 5.

## 5. Decisões novas

| Decisão | Motivo |
|---|---|
| Coluna `descricao` em `servicos`, fora do plano | Um único serviço ("Danos da natureza") tem esse campo, e o schema o perdia. O teste que reconstrói o `dados.json` pegou |
| O teste de RLS troca de perfil dentro do Postgres e desfaz tudo | O plano previa testar só pela API, mas uma cotação de teste gravada nunca mais poderia ser apagada. A API é conferida à parte, sem gravar |
| Migrations aplicadas por um script próprio, `npm run db:migrar` | Dispensa instalar a CLI do Supabase. O registro fica na mesma tabela que ela usa, então dá para trocar depois |
| Privilégios zerados antes de liberar o necessário | O padrão do Supabase pode dar acesso amplo a tabelas novas. Aqui, tabela nova nasce fechada e a migration precisa liberar |
| Vendedor e base não podem ser trocados numa negociação já criada | Impede transferir a venda. Vale também para o admin |
| `gravar_cotacao` confere de novo quem está cotando | Recusa usuário desativado e vendedor em negociação alheia, mesmo se a tela errar |
| Valor FIPE da negociação em `bigint` | `integer` pararia em R$ 21 milhões |
| Seed repetido mantém a configuração e só completa os usuários | Permite retomar uma execução interrompida sem perder edições |

## 6. Pendências e pontos de atenção

**Para você**

1. **Usuários de teste.** Faltavam as variáveis `SEED_*` no `.env.local`. Acrescentei ao fim do arquivo
   `admin@example.com` e `vendedor@example.com`, com senhas aleatórias. As outras linhas não mudaram.
   São esses os acessos a enviar na entrega, ou troque antes.
2. **WhatsApp do vendedor de teste** está vazio. O botão da proposta (fase 4) precisa de um número.

**Para as próximas fases**

3. **A numeração já avançou.** O teste de RLS consome 4 números por execução, então a primeira cotação
   real seria a nº 5. Dá para reiniciar a sequência antes da entrega, enquanto não houver cotações.
4. **Edição durante uma cotação.** O catálogo é lido em várias consultas. Se o admin salvar uma tabela
   no mesmo instante, a leitura pode misturar o antes e o depois. É raro, e se resolve com uma função
   única de leitura no banco.
5. **O admin pode se desativar ou se rebaixar.** A tela de usuários (fase 6) deve impedir que o sistema
   fique sem admin.
6. **`enviada_em`** já existe em `propostas`, mas só será preenchida quando houver o botão de envio.
7. **Certificado do banco.** A conexão dos scripts é criptografada, mas não confere o certificado do
   pooler. Não afeta o app, que não usa a `DATABASE_URL`.

**Segurança:** procurei os valores do `.env.local` em todo o histórico do Git, exceto os e-mails de
teste, e nenhum aparece.

## Anexo A: policies e privilégios

Arquivo `supabase/migrations/20261215120200_rls.sql`, completo.

```sql
-- Acesso por perfil. Regra geral: nada é permitido até aparecer aqui.
-- O anônimo não tem policy nem privilégio em nenhuma tabela.

-- ---------------------------------------------------------------------------
-- Privilégios: zera o padrão do Supabase e libera só o necessário
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated, service_role;
revoke all on all functions in schema public from public, anon, authenticated, service_role;
revoke all on all functions in schema private from public;

-- O mesmo para o que for criado depois, inclusive pelo painel do Supabase.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
-- EXECUTE para public é um padrão global do Postgres, por isso sem "in schema".
alter default privileges revoke execute on functions from public;

grant usage on schema public to anon, authenticated, service_role;

-- Servidor (chave de serviço): lê tudo, grava cotação só pela função.
grant select on all tables in schema public to service_role;
grant insert, update on public.perfis to service_role;
grant update (enviada_em) on public.propostas to service_role;
grant execute on function public.gravar_cotacao to service_role;

-- Usuário logado: as policies abaixo decidem as linhas.
grant select on all tables in schema public to authenticated;
grant insert, update on public.perfis to authenticated;
grant insert on public.negociacoes to authenticated;
-- Sem vendedor_id e base_id: ninguém transfere uma negociação pela API.
grant update (
  etapa, cliente_nome, cliente_celular, cliente_email, placa,
  tipo, marca, modelo, ano_modelo, valor_fipe_centavos, uf
) on public.negociacoes to authenticated;

-- ---------------------------------------------------------------------------
-- Funções de apoio
-- security definer: sem isso, a policy de perfis consultaria a si mesma.
-- Conferem `ativo`, então usuário desativado perde o acesso na hora.
-- ---------------------------------------------------------------------------

create function private.usuario_ativo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis where id = (select auth.uid()) and ativo
  );
$$;

create function private.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis where id = (select auth.uid()) and ativo and papel = 'admin'
  );
$$;

create function private.minha_base() returns text
language sql stable security definer set search_path = '' as $$
  select base_id from public.perfis where id = (select auth.uid()) and ativo;
$$;

revoke all on function private.usuario_ativo(), private.eh_admin(), private.minha_base() from public;
grant usage on schema private to authenticated;
grant execute on function private.usuario_ativo(), private.eh_admin(), private.minha_base()
  to authenticated;

-- ---------------------------------------------------------------------------
-- Configuração, preços e veículos
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  -- Todo usuário ativo lê.
  foreach t in array array[
    'regionais', 'regional_ufs', 'bases', 'base_regionais', 'categorias', 'servicos',
    'adicionais', 'adicional_conflitos', 'planos', 'plano_regionais', 'plano_servicos',
    'plano_adicionais', 'tabelas_preco', 'faixas', 'faixa_mensalidades',
    'listas_veiculos', 'lista_marcas'
  ] loop
    execute format(
      'create policy "usuário ativo lê" on public.%I for select to authenticated
         using ((select private.usuario_ativo()))', t);
  end loop;

  -- Só admin escreve. Categorias e listas de veículos ficam de fora: são só importadas.
  foreach t in array array[
    'regionais', 'regional_ufs', 'bases', 'base_regionais', 'servicos',
    'adicionais', 'adicional_conflitos', 'planos', 'plano_regionais', 'plano_servicos',
    'plano_adicionais', 'tabelas_preco', 'faixas', 'faixa_mensalidades'
  ] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "admin cria" on public.%I for insert to authenticated
         with check ((select private.eh_admin()))', t);
    execute format(
      'create policy "admin edita" on public.%I for update to authenticated
         using ((select private.eh_admin())) with check ((select private.eh_admin()))', t);
    execute format(
      'create policy "admin apaga" on public.%I for delete to authenticated
         using ((select private.eh_admin()))', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------------

create policy "lê o próprio ou admin lê todos" on public.perfis
  for select to authenticated
  using (id = (select auth.uid()) or (select private.eh_admin()));

create policy "admin cria" on public.perfis
  for insert to authenticated
  with check ((select private.eh_admin()));

create policy "admin edita" on public.perfis
  for update to authenticated
  using ((select private.eh_admin()))
  with check ((select private.eh_admin()));

-- ---------------------------------------------------------------------------
-- Negociações
-- ---------------------------------------------------------------------------

create policy "vendedor lê as suas, admin lê todas" on public.negociacoes
  for select to authenticated
  using (
    (select private.eh_admin())
    or (vendedor_id = (select auth.uid()) and (select private.usuario_ativo()))
  );

-- Sempre em nome próprio. O vendedor usa a base do perfil; o admin escolhe.
create policy "cria em nome próprio" on public.negociacoes
  for insert to authenticated
  with check (
    vendedor_id = (select auth.uid())
    and (
      (select private.eh_admin())
      or ((select private.usuario_ativo()) and base_id = (select private.minha_base()))
    )
  );

create policy "vendedor edita as suas, admin edita todas" on public.negociacoes
  for update to authenticated
  using (
    (select private.eh_admin())
    or (vendedor_id = (select auth.uid()) and (select private.usuario_ativo()))
  )
  with check (
    (select private.eh_admin())
    or (vendedor_id = (select auth.uid()) and (select private.usuario_ativo()))
  );

-- ---------------------------------------------------------------------------
-- Cotações e propostas: só leitura. Quem vê a negociação vê as cotações dela.
-- Não há policy nem privilégio de escrita: grava-se só por gravar_cotacao().
-- ---------------------------------------------------------------------------

create policy "lê as das negociações que vê" on public.cotacoes
  for select to authenticated
  using (negociacao_id in (select id from public.negociacoes));

create policy "lê as das cotações que vê" on public.propostas
  for select to authenticated
  using (cotacao_id in (select id from public.cotacoes));
```

## Anexo B: imutabilidade da cotação

Trecho de `supabase/migrations/20261215120100_negociacoes_cotacoes_propostas.sql`.

```sql
-- A cotação gravada nunca muda. O trigger vale até para a chave de serviço,
-- que ignora o RLS.
create function private.impedir_mudanca_em_cotacao() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Cotação gravada não pode ser alterada nem apagada. Faça uma nova.';
end;
$$;

create trigger cotacoes_imutaveis
  before update or delete on public.cotacoes
  for each row execute function private.impedir_mudanca_em_cotacao();

create trigger cotacoes_sem_truncate
  before truncate on public.cotacoes
  for each statement execute function private.impedir_mudanca_em_cotacao();
```

## Anexo C: ativação do RLS

O RLS é ligado na mesma migration que cria cada tabela, então nenhuma fica aberta entre uma e outra.

```sql
alter table public.regionais enable row level security;
alter table public.regional_ufs enable row level security;
alter table public.bases enable row level security;
alter table public.base_regionais enable row level security;
alter table public.categorias enable row level security;
alter table public.servicos enable row level security;
alter table public.adicionais enable row level security;
alter table public.adicional_conflitos enable row level security;
alter table public.planos enable row level security;
alter table public.plano_regionais enable row level security;
alter table public.plano_servicos enable row level security;
alter table public.plano_adicionais enable row level security;
alter table public.listas_veiculos enable row level security;
alter table public.lista_marcas enable row level security;
alter table public.tabelas_preco enable row level security;
alter table public.faixas enable row level security;
alter table public.faixa_mensalidades enable row level security;
alter table public.perfis enable row level security;
alter table public.negociacoes enable row level security;
alter table public.cotacoes enable row level security;
alter table public.propostas enable row level security;
```
