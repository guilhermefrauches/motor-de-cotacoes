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
