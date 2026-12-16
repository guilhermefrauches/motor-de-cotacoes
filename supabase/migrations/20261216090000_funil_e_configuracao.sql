-- Motivo da perda, gravação da Configuração em uma transação, leitura única do catálogo e
-- trava do último admin.

-- ---------------------------------------------------------------------------
-- Funil: motivo da perda
-- ---------------------------------------------------------------------------

alter table public.negociacoes
  add column motivo_perda text check (
    motivo_perda in ('preco', 'concorrente', 'sem_resposta', 'desistiu', 'sem_cobertura', 'outro')
  ),
  add column perda_detalhe text check (char_length(perda_detalhe) <= 200);

update public.negociacoes
set motivo_perda = 'outro', perda_detalhe = 'Não informado'
where etapa = 'perdida';

alter table public.negociacoes
  add constraint negociacoes_motivo_so_na_perdida check (
    (etapa = 'perdida') = (motivo_perda is not null)
    and (perda_detalhe is null or motivo_perda is not null)
    and (motivo_perda is distinct from 'outro' or btrim(coalesce(perda_detalhe, '')) <> '')
  );

grant update (motivo_perda, perda_detalhe) on public.negociacoes to authenticated;

-- ---------------------------------------------------------------------------
-- Usuários: sempre sobra um admin ativo
-- ---------------------------------------------------------------------------

-- O bloqueio enfileira mudanças simultâneas: sem ele, dois admins poderiam se desativar ao
-- mesmo tempo, cada um vendo o outro ainda ativo.
create function private.manter_um_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.papel = 'admin' and old.ativo
    and (tg_op = 'DELETE' or new.papel <> 'admin' or not new.ativo)
  then
    perform pg_advisory_xact_lock(hashtext('perfis.ultimo_admin'));
    if not exists (
      select 1 from public.perfis where papel = 'admin' and ativo and id <> old.id
    ) then
      raise exception 'O sistema precisa de ao menos um administrador ativo.';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger perfis_manter_um_admin
  before update or delete on public.perfis
  for each row execute function private.manter_um_admin();

-- ---------------------------------------------------------------------------
-- Gravação da Configuração
-- Cada função grava o cadastro e o que depende dele, tudo ou nada. São "security invoker":
-- o RLS das tabelas continua valendo aqui dentro. O `exigir_admin` só dá um erro mais claro.
-- Com `nova`, cria; sem, altera o que já existe. P0002 = não existe mais.
-- ---------------------------------------------------------------------------

create function private.exigir_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.eh_admin() then
    raise exception 'Só o administrador altera a configuração.'
      using errcode = 'insufficient_privilege';
  end if;
end;
$$;
grant execute on function private.exigir_admin() to authenticated;

create function public.salvar_regional(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p ->> 'id';
begin
  perform private.exigir_admin();
  if (p ->> 'nova')::boolean then
    insert into public.regionais (id, nome) values (v_id, p ->> 'nome');
  else
    update public.regionais set nome = p ->> 'nome' where id = v_id;
    if not found then raise no_data_found; end if;
  end if;

  delete from public.regional_ufs
  where regional_id = v_id and not (p -> 'ufs' ? uf);
  -- Estado que era de outra regional passa para esta: cada um pertence a uma só (R1).
  insert into public.regional_ufs (uf, regional_id)
  select uf, v_id from jsonb_array_elements_text(p -> 'ufs') as uf
  on conflict (uf) do update set regional_id = excluded.regional_id;
end;
$$;

create function public.salvar_base(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p ->> 'id';
begin
  perform private.exigir_admin();
  if (p ->> 'nova')::boolean then
    insert into public.bases (id, nome, publico) values (v_id, p ->> 'nome', p ->> 'publico');
  else
    update public.bases set nome = p ->> 'nome', publico = p ->> 'publico' where id = v_id;
    if not found then raise no_data_found; end if;
  end if;

  delete from public.base_regionais where base_id = v_id;
  insert into public.base_regionais (base_id, regional_id)
  select v_id, r from jsonb_array_elements_text(p -> 'regionais') as r;
end;
$$;

create function public.salvar_adicional(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p ->> 'id';
  v_preco integer := (p ->> 'preco_centavos')::integer;
begin
  perform private.exigir_admin();
  if (p ->> 'nova')::boolean then
    insert into public.adicionais (id, nome, preco_centavos) values (v_id, p ->> 'nome', v_preco);
  else
    update public.adicionais set nome = p ->> 'nome', preco_centavos = v_preco where id = v_id;
    if not found then raise no_data_found; end if;
  end if;

  delete from public.adicional_conflitos where v_id in (adicional_a, adicional_b);
  insert into public.adicional_conflitos (adicional_a, adicional_b)
  select least(v_id collate "C", outro collate "C"), greatest(v_id collate "C", outro collate "C")
  from jsonb_array_elements_text(p -> 'conflita_com') as outro;

  -- O preço cobrado é o da composição do plano (R19), não o do cadastro.
  if (p ->> 'aplicar_nos_planos')::boolean then
    update public.plano_adicionais set preco_centavos = v_preco where adicional_id = v_id;
  end if;
end;
$$;

create function public.salvar_plano(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p ->> 'id';
  v_tipo text := p ->> 'tipo_veiculo';
  r jsonb;
begin
  perform private.exigir_admin();
  if (p ->> 'nova')::boolean then
    insert into public.planos (id, nome, descricao, tipo_veiculo, ordem)
    values (v_id, p ->> 'nome', p ->> 'descricao', v_tipo, (p ->> 'ordem')::integer);
  else
    -- Com preço nas tabelas, trocar o tipo deixaria mensalidade de carro em plano de moto.
    if exists (select 1 from public.planos where id = v_id and tipo_veiculo <> v_tipo)
      and exists (select 1 from public.faixa_mensalidades where plano_id = v_id)
    then
      raise exception 'Plano com preço nas tabelas não muda de tipo de veículo.'
        using errcode = 'check_violation';
    end if;
    update public.planos
    set nome = p ->> 'nome', descricao = p ->> 'descricao', tipo_veiculo = v_tipo,
        ordem = (p ->> 'ordem')::integer
    where id = v_id;
    if not found then raise no_data_found; end if;
  end if;

  delete from public.plano_regionais where plano_id = v_id;
  delete from public.plano_servicos where plano_id = v_id;
  delete from public.plano_adicionais where plano_id = v_id;

  for r in select * from jsonb_array_elements(p -> 'regionais') loop
    insert into public.plano_regionais (plano_id, regional_id) values (v_id, r ->> 'regional_id');

    insert into public.plano_servicos (plano_id, regional_id, servico_id, detalhe, posicao)
    select v_id, r ->> 'regional_id', s.item ->> 'servico_id', s.item ->> 'detalhe', s.n - 1
    from jsonb_array_elements(r -> 'servicos') with ordinality as s (item, n);

    insert into public.plano_adicionais (plano_id, regional_id, adicional_id, preco_centavos, posicao)
    select v_id, r ->> 'regional_id', a.item ->> 'adicional_id',
           (a.item ->> 'preco_centavos')::integer, a.n - 1
    from jsonb_array_elements(r -> 'adicionais') with ordinality as a (item, n);
  end loop;
end;
$$;

-- Aumenta a cada gravação. Quem salva diz a versão que abriu: se outro admin salvou antes,
-- a gravação é recusada em vez de apagar o trabalho dele.
alter table public.tabelas_preco add column versao integer not null default 1;

-- Apaga e regrava as faixas: mover o limite entre duas, uma de cada vez, criaria uma
-- sobreposição passageira. P0409 = outro admin salvou antes.
create function public.salvar_tabela_preco(p jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p ->> 'id';
  v_faixa_id uuid;
  f jsonb;
begin
  perform private.exigir_admin();
  if (p ->> 'nova')::boolean then
    insert into public.tabelas_preco (
      id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_id
    ) values (
      v_id, p ->> 'regional_id', p ->> 'nome', (p ->> 'vigente_de')::date,
      (p ->> 'vigente_ate')::date, (p ->> 'adesao_padrao_centavos')::integer, p ->> 'lista_id'
    );
  else
    if not exists (select 1 from public.tabelas_preco where id = v_id) then
      raise no_data_found;
    end if;
    update public.tabelas_preco
    set nome = p ->> 'nome', vigente_de = (p ->> 'vigente_de')::date,
        vigente_ate = (p ->> 'vigente_ate')::date,
        adesao_padrao_centavos = (p ->> 'adesao_padrao_centavos')::integer,
        versao = versao + 1
    where id = v_id and versao = (p ->> 'versao')::integer;
    if not found then
      raise exception 'Outra pessoa salvou esta tabela antes.' using errcode = 'P0409';
    end if;
    delete from public.faixas where tabela_id = v_id;
  end if;

  for f in select * from jsonb_array_elements(p -> 'faixas') loop
    insert into public.faixas (
      tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
      participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador
    ) values (
      v_id, f ->> 'categoria_id', (f ->> 'fipe_de_centavos')::integer,
      (f ->> 'fipe_ate_centavos')::integer, (f ->> 'adesao_centavos')::integer,
      f ->> 'participacao_tipo', (f ->> 'participacao_centavos')::integer,
      (f ->> 'participacao_bps')::integer, (f ->> 'cobra_rastreador')::boolean
    ) returning id into v_faixa_id;

    insert into public.faixa_mensalidades (faixa_id, plano_id, mensalidade_centavos)
    select v_faixa_id, m.key, m.value::integer from jsonb_each_text(f -> 'mensalidades') as m;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leitura do catálogo
-- ---------------------------------------------------------------------------

-- Uma consulta só enxerga um único momento do banco. Lendo tabela por tabela, uma gravação do
-- admin no meio poderia misturar preços antigos e novos em uma cotação que não muda mais.
-- Das listas de veículos vem só a marca pedida: é a única que o motor consulta (R8).
create function public.ler_catalogo(p_marca text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'regionais', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.regionais t),
    'regional_ufs', (select coalesce(jsonb_agg(t order by t.uf), '[]') from public.regional_ufs t),
    'bases', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.bases t),
    'base_regionais', (
      select coalesce(jsonb_agg(t order by t.base_id, t.regional_id), '[]')
      from public.base_regionais t),
    'categorias', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.categorias t),
    'servicos', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.servicos t),
    'adicionais', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.adicionais t),
    'adicional_conflitos', (
      select coalesce(jsonb_agg(t order by t.adicional_a, t.adicional_b), '[]')
      from public.adicional_conflitos t),
    'planos', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.planos t),
    'plano_regionais', (
      select coalesce(jsonb_agg(t order by t.plano_id, t.regional_id), '[]')
      from public.plano_regionais t),
    'plano_servicos', (
      select coalesce(jsonb_agg(t order by t.plano_id, t.regional_id, t.posicao), '[]')
      from public.plano_servicos t),
    'plano_adicionais', (
      select coalesce(jsonb_agg(t order by t.plano_id, t.regional_id, t.posicao), '[]')
      from public.plano_adicionais t),
    'listas_veiculos', (
      select coalesce(jsonb_agg(t order by t.id), '[]') from public.listas_veiculos t),
    'lista_marcas', (
      select coalesce(jsonb_agg(t order by t.id), '[]')
      from public.lista_marcas t where t.marca_normalizada = p_marca),
    'tabelas_preco', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.tabelas_preco t),
    'faixas', (select coalesce(jsonb_agg(t order by t.id), '[]') from public.faixas t),
    'faixa_mensalidades', (
      select coalesce(jsonb_agg(t order by t.faixa_id, t.plano_id), '[]')
      from public.faixa_mensalidades t)
  );
$$;

grant execute on function
  public.salvar_regional(jsonb), public.salvar_base(jsonb), public.salvar_adicional(jsonb),
  public.salvar_plano(jsonb), public.salvar_tabela_preco(jsonb), public.ler_catalogo(text)
  to authenticated;
