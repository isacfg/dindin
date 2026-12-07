-- dindin · Schema Open Finance (Meu Pluggy), Regras de Categorização e Idempotência em entries (UC-13 / Ticket #17)

-- ---------------------------------------------------------------------------
-- 1. Conexões Open Finance (Meu Pluggy) — credenciais cifradas por usuário
-- ---------------------------------------------------------------------------
create table if not exists public.pluggy_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pluggy_item_id text not null check (char_length(btrim(pluggy_item_id)) between 1 and 120),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  institution_name text not null default '' check (char_length(btrim(institution_name)) <= 80),
  pluggy_client_id text not null check (char_length(btrim(pluggy_client_id)) between 1 and 120),
  encrypted_client_secret text not null,
  secret_iv text not null,
  status text not null default 'active' check (status in ('active', 'syncing', 'error')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pluggy_connections_user_item_unique unique (user_id, pluggy_item_id)
);

create index if not exists pluggy_connections_user_idx
  on public.pluggy_connections (user_id, created_at desc);

drop trigger if exists pluggy_connections_set_updated_at on public.pluggy_connections;
create trigger pluggy_connections_set_updated_at
  before update on public.pluggy_connections
  for each row execute function public.set_updated_at();

alter table public.pluggy_connections enable row level security;

drop policy if exists "pluggy_connections_select_own" on public.pluggy_connections;
create policy "pluggy_connections_select_own"
  on public.pluggy_connections for select
  using (auth.uid() = user_id);

drop policy if exists "pluggy_connections_insert_own" on public.pluggy_connections;
create policy "pluggy_connections_insert_own"
  on public.pluggy_connections for insert
  with check (auth.uid() = user_id);

drop policy if exists "pluggy_connections_update_own" on public.pluggy_connections;
create policy "pluggy_connections_update_own"
  on public.pluggy_connections for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "pluggy_connections_delete_own" on public.pluggy_connections;
create policy "pluggy_connections_delete_own"
  on public.pluggy_connections for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2. Contas Conectadas (corrente/poupança BANK ou cartão CREDIT)
-- ---------------------------------------------------------------------------
create table if not exists public.pluggy_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id uuid not null references public.pluggy_connections (id) on delete cascade,
  pluggy_account_id text not null check (char_length(btrim(pluggy_account_id)) between 1 and 120),
  type text not null check (type in ('BANK', 'CREDIT')),
  subtype text not null default '',
  name text not null check (char_length(btrim(name)) between 1 and 80),
  number_mask text not null default '',
  balance_cents integer not null default 0,
  currency_code text not null default 'BRL',
  card_id uuid references public.cards (id) on delete set null,
  sync_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pluggy_accounts_user_account_unique unique (user_id, pluggy_account_id)
);

create index if not exists pluggy_accounts_connection_idx
  on public.pluggy_accounts (connection_id);

create index if not exists pluggy_accounts_user_idx
  on public.pluggy_accounts (user_id);

drop trigger if exists pluggy_accounts_set_updated_at on public.pluggy_accounts;
create trigger pluggy_accounts_set_updated_at
  before update on public.pluggy_accounts
  for each row execute function public.set_updated_at();

alter table public.pluggy_accounts enable row level security;

drop policy if exists "pluggy_accounts_select_household" on public.pluggy_accounts;
create policy "pluggy_accounts_select_household"
  on public.pluggy_accounts for select
  using (public.same_household(user_id));

drop policy if exists "pluggy_accounts_insert_own" on public.pluggy_accounts;
create policy "pluggy_accounts_insert_own"
  on public.pluggy_accounts for insert
  with check (auth.uid() = user_id);

drop policy if exists "pluggy_accounts_update_own" on public.pluggy_accounts;
create policy "pluggy_accounts_update_own"
  on public.pluggy_accounts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "pluggy_accounts_delete_own" on public.pluggy_accounts;
create policy "pluggy_accounts_delete_own"
  on public.pluggy_accounts for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 3. Regras de Categorização automática do Espaço do Casal
-- ---------------------------------------------------------------------------
create table if not exists public.pluggy_category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  match_pattern text not null check (char_length(btrim(match_pattern)) between 2 and 80),
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists pluggy_category_rules_user_pattern_unique_idx
  on public.pluggy_category_rules (user_id, lower(btrim(match_pattern)));

alter table public.pluggy_category_rules enable row level security;

drop policy if exists "pluggy_category_rules_select_household" on public.pluggy_category_rules;
create policy "pluggy_category_rules_select_household"
  on public.pluggy_category_rules for select
  using (public.same_household(user_id));

drop policy if exists "pluggy_category_rules_insert_household" on public.pluggy_category_rules;
create policy "pluggy_category_rules_insert_household"
  on public.pluggy_category_rules for insert
  with check (public.same_household(user_id));

drop policy if exists "pluggy_category_rules_update_household" on public.pluggy_category_rules;
create policy "pluggy_category_rules_update_household"
  on public.pluggy_category_rules for update
  using (public.same_household(user_id))
  with check (public.same_household(user_id));

drop policy if exists "pluggy_category_rules_delete_household" on public.pluggy_category_rules;
create policy "pluggy_category_rules_delete_household"
  on public.pluggy_category_rules for delete
  using (public.same_household(user_id));

-- ---------------------------------------------------------------------------
-- 4. Extensões em public.entries para idempotência e curadoria Open Finance
-- ---------------------------------------------------------------------------
alter table public.entries
  add column if not exists external_source text,
  add column if not exists external_id text,
  add column if not exists is_ignored boolean not null default false,
  add column if not exists ignore_reason text,
  add column if not exists manual_override boolean not null default false,
  add column if not exists pluggy_account_id uuid references public.pluggy_accounts (id) on delete set null,
  add column if not exists pluggy_bill_id text;

create unique index if not exists entries_user_external_unique_idx
  on public.entries (user_id, external_source, external_id)
  where external_source is not null and external_id is not null;

create index if not exists entries_pluggy_account_idx
  on public.entries (pluggy_account_id)
  where pluggy_account_id is not null;
