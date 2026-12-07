-- dindin · Migração inicial do schema base (Spec #1 / ADR-0001 / ADR-0002)
-- Todas as quantias monetárias são armazenadas em centavos inteiros positivos (amount_cents > 0).
-- Todas as tabelas possuem Row Level Security (RLS) ativo restringindo acesso a auth.uid() = user_id.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Perfis e preferências visuais do usuário
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(btrim(display_name)) <= 80),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  mascot_flavor text not null default 'limao' check (
    mascot_flavor in (
      'ninho',
      'chocolate',
      'pedacinho_do_ceu',
      'biscoito',
      'coco_queimado',
      'morango',
      'limao',
      'maracuja',
      'acai',
      'pistache'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2. Categorias de gasto (Flavor-Has-Meaning Rule: nunca Limão)
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  icon text not null check (char_length(btrim(icon)) between 1 and 40),
  flavor text not null check (
    flavor in (
      'goiaba',
      'maracuja',
      'ceu',
      'acai',
      'cupuacu',
      'chocolate',
      'coco_queimado',
      'pistache'
    )
  ),
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists categories_user_name_unique_idx
  on public.categories (user_id, lower(btrim(name)));

create index if not exists categories_user_sort_idx
  on public.categories (user_id, sort_order, created_at);

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy "categories_select_own"
  on public.categories for select
  using (auth.uid() = user_id);

create policy "categories_insert_own"
  on public.categories for insert
  with check (auth.uid() = user_id);

create policy "categories_update_own"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "categories_delete_own"
  on public.categories for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3. Cartões de crédito (agrupadores de Fatura por Competência)
-- ---------------------------------------------------------------------------
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null check (
    color in ('goiaba', 'maracuja', 'ceu', 'acai', 'cupuacu', 'grafite')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists cards_user_name_unique_idx
  on public.cards (user_id, lower(btrim(name)));

drop trigger if exists cards_set_updated_at on public.cards;
create trigger cards_set_updated_at
  before update on public.cards
  for each row execute function public.set_updated_at();

alter table public.cards enable row level security;

create policy "cards_select_own"
  on public.cards for select
  using (auth.uid() = user_id);

create policy "cards_insert_own"
  on public.cards for insert
  with check (auth.uid() = user_id);

create policy "cards_update_own"
  on public.cards for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "cards_delete_own"
  on public.cards for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 4. Recorrências mensais (entradas e gastos fixos versionados por Competência)
-- ---------------------------------------------------------------------------
create table if not exists public.recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_cents integer not null check (amount_cents > 0),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  category_id uuid references public.categories (id) on delete restrict,
  card_id uuid references public.cards (id) on delete set null,
  day_of_month smallint not null check (day_of_month between 1 and 31),
  start_month text not null check (start_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  end_month text check (
    end_month is null
    or (
      end_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
      and end_month >= start_month
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurrences_kind_fields_check check (
    (kind = 'expense' and category_id is not null)
    or (kind = 'income' and category_id is null and card_id is null)
  )
);

create index if not exists recurrences_user_window_idx
  on public.recurrences (user_id, start_month, end_month);

create index if not exists recurrences_user_category_idx
  on public.recurrences (user_id, category_id)
  where category_id is not null;

create index if not exists recurrences_user_card_idx
  on public.recurrences (user_id, card_id)
  where card_id is not null;

drop trigger if exists recurrences_set_updated_at on public.recurrences;
create trigger recurrences_set_updated_at
  before update on public.recurrences
  for each row execute function public.set_updated_at();

alter table public.recurrences enable row level security;

create policy "recurrences_select_own"
  on public.recurrences for select
  using (auth.uid() = user_id);

create policy "recurrences_insert_own"
  on public.recurrences for insert
  with check (auth.uid() = user_id);

create policy "recurrences_update_own"
  on public.recurrences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "recurrences_delete_own"
  on public.recurrences for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 5. Lançamentos unificados (gastos e entradas em centavos inteiros)
-- ---------------------------------------------------------------------------
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_cents integer not null check (amount_cents > 0),
  occurred_on date not null,
  competencia text not null check (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  category_id uuid references public.categories (id) on delete restrict,
  card_id uuid references public.cards (id) on delete set null,
  recurrence_id uuid references public.recurrences (id) on delete set null,
  recurrence_month text check (
    recurrence_month is null
    or recurrence_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint entries_kind_fields_check check (
    (kind = 'expense' and category_id is not null)
    or (kind = 'income' and category_id is null and card_id is null)
  ),
  constraint entries_recurrence_pair_check check (
    (recurrence_id is null and recurrence_month is null)
    or (recurrence_id is not null and recurrence_month is not null)
  )
);

create unique index if not exists entries_recurrence_month_unique_idx
  on public.entries (recurrence_id, recurrence_month)
  where recurrence_id is not null;

create index if not exists entries_user_competencia_idx
  on public.entries (user_id, competencia, occurred_on desc, created_at desc);

create index if not exists entries_user_category_idx
  on public.entries (user_id, category_id)
  where category_id is not null;

create index if not exists entries_user_card_idx
  on public.entries (user_id, card_id, competencia)
  where card_id is not null;

drop trigger if exists entries_set_updated_at on public.entries;
create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

alter table public.entries enable row level security;

create policy "entries_select_own"
  on public.entries for select
  using (auth.uid() = user_id);

create policy "entries_insert_own"
  on public.entries for insert
  with check (auth.uid() = user_id);

create policy "entries_update_own"
  on public.entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "entries_delete_own"
  on public.entries for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 6. Exceções de recorrência ("Só neste mês" -> skip ou override)
-- ---------------------------------------------------------------------------
create table if not exists public.recurrence_exceptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recurrence_id uuid not null references public.recurrences (id) on delete cascade,
  competencia text not null check (competencia ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  action text not null check (action in ('skip', 'override')),
  override_entry_id uuid references public.entries (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint recurrence_exceptions_unique_month unique (recurrence_id, competencia)
);

create index if not exists recurrence_exceptions_user_competencia_idx
  on public.recurrence_exceptions (user_id, competencia);

alter table public.recurrence_exceptions enable row level security;

create policy "recurrence_exceptions_select_own"
  on public.recurrence_exceptions for select
  using (auth.uid() = user_id);

create policy "recurrence_exceptions_insert_own"
  on public.recurrence_exceptions for insert
  with check (auth.uid() = user_id);

create policy "recurrence_exceptions_update_own"
  on public.recurrence_exceptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "recurrence_exceptions_delete_own"
  on public.recurrence_exceptions for delete
  using (auth.uid() = user_id);
