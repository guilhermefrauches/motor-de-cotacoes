-- Configuração, preços e listas de veículos.
-- Dinheiro é sempre inteiro, em centavos. Os ids são os mesmos códigos do dados.json.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Regionais e bases
-- ---------------------------------------------------------------------------

create table public.regionais (
  id text primary key,
  nome text not null
);

-- A UF é a chave: um estado pertence a uma regional só (R1).
create table public.regional_ufs (
  uf text primary key check (uf ~ '^[A-Z]{2}$'),
  regional_id text not null references public.regionais on delete cascade
);
create index on public.regional_ufs (regional_id);

create table public.bases (
  id text primary key,
  nome text not null,
  publico text not null check (publico in ('interno', 'externo'))
);

create table public.base_regionais (
  base_id text not null references public.bases on delete cascade,
  regional_id text not null references public.regionais on delete restrict,
  primary key (base_id, regional_id)
);
create index on public.base_regionais (regional_id);

-- ---------------------------------------------------------------------------
-- Serviços, adicionais e planos
-- ---------------------------------------------------------------------------

create table public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null
);

create table public.servicos (
  id text primary key,
  nome text not null,
  tipo text not null,
  descricao text
);

-- preco_centavos é o preço sugerido. O cobrado é o de plano_adicionais (R19).
create table public.adicionais (
  id text primary key,
  nome text not null,
  preco_centavos integer not null check (preco_centavos >= 0)
);

-- Cada par aparece uma vez só, em ordem. O conflito vale nos dois sentidos (R21).
create table public.adicional_conflitos (
  adicional_a text not null references public.adicionais on delete cascade,
  adicional_b text not null references public.adicionais on delete cascade,
  primary key (adicional_a, adicional_b),
  check (adicional_a collate "C" < adicional_b collate "C")
);
create index on public.adicional_conflitos (adicional_b);

create table public.planos (
  id text primary key,
  nome text not null,
  descricao text not null default '',
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null
);

create table public.plano_regionais (
  plano_id text not null references public.planos on delete cascade,
  regional_id text not null references public.regionais on delete restrict,
  primary key (plano_id, regional_id)
);
create index on public.plano_regionais (regional_id);

-- Composição do plano em cada regional, na ordem de `posicao` (R18, R19).
create table public.plano_servicos (
  plano_id text not null references public.planos on delete cascade,
  regional_id text not null references public.regionais on delete restrict,
  servico_id text not null references public.servicos on delete restrict,
  detalhe text,
  posicao integer not null,
  primary key (plano_id, regional_id, servico_id)
);
create index on public.plano_servicos (regional_id);
create index on public.plano_servicos (servico_id);

create table public.plano_adicionais (
  plano_id text not null references public.planos on delete cascade,
  regional_id text not null references public.regionais on delete restrict,
  adicional_id text not null references public.adicionais on delete restrict,
  preco_centavos integer not null check (preco_centavos >= 0),
  posicao integer not null,
  primary key (plano_id, regional_id, adicional_id)
);
create index on public.plano_adicionais (regional_id);
create index on public.plano_adicionais (adicional_id);

-- ---------------------------------------------------------------------------
-- Listas de veículos (só importadas)
-- ---------------------------------------------------------------------------

create table public.listas_veiculos (
  id text primary key
);

-- marca_normalizada é gravada pela mesma função normalizar() do motor (R7).
create table public.lista_marcas (
  id uuid primary key default gen_random_uuid(),
  lista_id text not null references public.listas_veiculos on delete cascade,
  categoria_id text not null references public.categorias on delete restrict,
  marca text not null,
  marca_normalizada text not null,
  ano_minimo integer,
  familias text[] not null default '{}',
  versoes text[] not null default '{}',
  unique (lista_id, marca_normalizada, categoria_id)
);
create index on public.lista_marcas (marca_normalizada);
create index on public.lista_marcas (categoria_id);

-- ---------------------------------------------------------------------------
-- Tabelas de preço
-- ---------------------------------------------------------------------------

-- Vigências podem se sobrepor: vale a de início mais recente (R4).
-- O unique impede duas com o mesmo início, que não teriam desempate.
create table public.tabelas_preco (
  id text primary key,
  regional_id text not null references public.regionais on delete restrict,
  nome text not null,
  vigente_de date not null,
  vigente_ate date check (vigente_ate >= vigente_de),
  adesao_padrao_centavos integer not null check (adesao_padrao_centavos >= 0),
  lista_id text not null references public.listas_veiculos on delete restrict,
  unique (regional_id, vigente_de)
);
create index on public.tabelas_preco (lista_id);

create table public.faixas (
  id uuid primary key default gen_random_uuid(),
  tabela_id text not null references public.tabelas_preco on delete cascade,
  categoria_id text not null references public.categorias on delete restrict,
  fipe_de_centavos integer not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos integer not null,
  adesao_centavos integer check (adesao_centavos >= 0),
  participacao_tipo text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos integer check (participacao_centavos >= 0),
  participacao_bps integer check (participacao_bps between 0 and 10000),
  cobra_rastreador boolean not null default false,
  constraint faixas_intervalo check (fipe_ate_centavos >= fipe_de_centavos),
  constraint faixas_participacao check (
    (participacao_tipo = 'fixa' and participacao_centavos is not null and participacao_bps is null)
    or
    (participacao_tipo = 'percentual' and participacao_bps is not null and participacao_centavos is null)
  ),
  -- As duas pontas são da faixa (R10), por isso o intervalo é fechado.
  constraint faixas_sem_sobreposicao exclude using gist (
    tabela_id with =,
    categoria_id with =,
    int4range(fipe_de_centavos, fipe_ate_centavos, '[]') with &&
  )
);
create index on public.faixas (categoria_id);

create table public.faixa_mensalidades (
  faixa_id uuid not null references public.faixas on delete cascade,
  plano_id text not null references public.planos on delete restrict,
  mensalidade_centavos integer not null check (mensalidade_centavos >= 0),
  primary key (faixa_id, plano_id)
);
create index on public.faixa_mensalidades (plano_id);

-- RLS ligada desde a criação. As policies ficam na migration de RLS.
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
