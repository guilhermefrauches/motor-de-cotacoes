-- Usuários, negociações, cotações imutáveis e propostas.

create extension if not exists pgcrypto with schema extensions;

-- Funções de apoio ficam fora do schema exposto pela API.
create schema if not exists private;

create table public.perfis (
  id uuid primary key references auth.users on delete cascade,
  nome text not null,
  papel text not null check (papel in ('admin', 'vendedor')),
  base_id text references public.bases on delete restrict,
  whatsapp text check (whatsapp ~ '^[0-9]{10,15}$'),
  ativo boolean not null default true,
  -- O vendedor cota sempre pela base do perfil.
  constraint perfis_vendedor_tem_base check (papel = 'admin' or base_id is not null)
);
create index on public.perfis (base_id);

create table public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  vendedor_id uuid not null default auth.uid() references public.perfis on delete restrict,
  base_id text not null references public.bases on delete restrict,
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  cliente_nome text not null check (btrim(cliente_nome) <> ''),
  cliente_celular text not null,
  cliente_email text,
  placa text,
  tipo text not null check (tipo in ('carro', 'moto', 'caminhao')),
  marca text not null,
  modelo text not null,
  ano_modelo integer,
  valor_fipe_centavos bigint not null check (valor_fipe_centavos >= 0),
  uf text check (uf ~ '^[A-Z]{2}$'),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index on public.negociacoes (vendedor_id, etapa);
create index on public.negociacoes (base_id);

create function private.tocar_atualizada_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizada_em := now();
  return new;
end;
$$;

create trigger negociacoes_atualizada_em
  before update on public.negociacoes
  for each row execute function private.tocar_atualizada_em();

-- ---------------------------------------------------------------------------
-- Cotações (R26)
-- ---------------------------------------------------------------------------

create sequence public.cotacoes_numero_seq as bigint;

-- `retrato` é o documento. As outras colunas existem só para listar e filtrar.
-- vendedor_id é quem cotou; plano_id não tem chave estrangeira de propósito,
-- para a configuração mudar sem afetar cotações antigas.
create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint not null unique,
  negociacao_id uuid not null references public.negociacoes on delete restrict,
  vendedor_id uuid not null references public.perfis on delete restrict,
  status text not null check (status in ('ok', 'fora_da_tabela')),
  motivo text,
  plano_id text,
  mensalidade_final_centavos integer check (mensalidade_final_centavos >= 0),
  adesao_final_centavos integer check (adesao_final_centavos >= 0),
  valida_ate date,
  retrato jsonb not null,
  criada_em timestamptz not null default now(),
  constraint cotacoes_coerente check (
    (status = 'ok' and motivo is null
      and num_nulls(plano_id, mensalidade_final_centavos, adesao_final_centavos, valida_ate) = 0)
    or
    (status = 'fora_da_tabela' and motivo is not null
      and num_nonnulls(plano_id, mensalidade_final_centavos, adesao_final_centavos, valida_ate) = 0)
  )
);
alter sequence public.cotacoes_numero_seq owned by public.cotacoes.numero;
create index on public.cotacoes (negociacao_id);
create index on public.cotacoes (vendedor_id);
create index on public.cotacoes (criada_em desc);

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

-- ---------------------------------------------------------------------------
-- Propostas (link público)
-- ---------------------------------------------------------------------------

-- Separada da cotação porque enviada_em muda. O token tem 128 bits.
create table public.propostas (
  id uuid primary key default gen_random_uuid(),
  cotacao_id uuid not null unique references public.cotacoes on delete restrict,
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  criada_em timestamptz not null default now(),
  enviada_em timestamptz
);

-- Único caminho para gravar uma cotação. Só o servidor executa, depois de recalcular.
-- Grava a cotação, cria a proposta (se houver preço) e move a negociação, tudo junto.
create function public.gravar_cotacao(
  p_negociacao_id uuid,
  p_vendedor_id uuid,
  p_status text,
  p_retrato jsonb,
  p_motivo text default null,
  p_plano_id text default null,
  p_mensalidade_final_centavos integer default null,
  p_adesao_final_centavos integer default null,
  p_valida_ate date default null
) returns table (cotacao_id uuid, numero bigint, token text)
language plpgsql security definer set search_path = '' as $$
declare
  v_dono uuid;
  v_cotacao_id uuid;
  v_token text;
  v_numero bigint;
  v_agora timestamptz := now();
begin
  select n.vendedor_id into v_dono
  from public.negociacoes n
  where n.id = p_negociacao_id
  for update;
  if not found then
    raise exception 'Negociação não encontrada.';
  end if;

  if not exists (
    select 1 from public.perfis p
    where p.id = p_vendedor_id and p.ativo and (p.papel = 'admin' or p.id = v_dono)
  ) then
    raise exception 'Usuário sem permissão para cotar esta negociação.'
      using errcode = 'insufficient_privilege';
  end if;

  v_numero := nextval('public.cotacoes_numero_seq');

  insert into public.cotacoes (
    numero, negociacao_id, vendedor_id, status, motivo, plano_id,
    mensalidade_final_centavos, adesao_final_centavos, valida_ate, retrato, criada_em
  ) values (
    v_numero, p_negociacao_id, p_vendedor_id, p_status, p_motivo, p_plano_id,
    p_mensalidade_final_centavos, p_adesao_final_centavos, p_valida_ate,
    p_retrato || jsonb_build_object('numero', v_numero, 'criada_em', v_agora), v_agora
  ) returning id into v_cotacao_id;

  -- Fora da tabela não tem link público.
  if p_status = 'ok' then
    insert into public.propostas as pr (cotacao_id) values (v_cotacao_id)
    returning pr.token into v_token;
  end if;

  update public.negociacoes
  set etapa = 'cotacao'
  where id = p_negociacao_id and etapa = 'novo_lead';

  return query select v_cotacao_id, v_numero, v_token;
end;
$$;

alter table public.perfis enable row level security;
alter table public.negociacoes enable row level security;
alter table public.cotacoes enable row level security;
alter table public.propostas enable row level security;
