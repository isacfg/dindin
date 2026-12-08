-- dindin · Reservas & Cofrinhos (sincronizados via Pluggy /investments + reservas manuais)

create table if not exists public.reserves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id uuid references public.pluggy_connections (id) on delete set null,
  external_source text check (external_source is null or external_source in ('pluggy')),
  external_id text,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  custom_name text check (custom_name is null or char_length(btrim(custom_name)) between 1 and 80),
  institution_name text not null default '' check (char_length(btrim(institution_name)) <= 80),
  investment_type text not null default 'MANUAL' check (
    investment_type in (
      'FIXED_INCOME',
      'MUTUAL_FUND',
      'SECURITY',
      'EQUITY',
      'ETF',
      'COE',
      'OTHER',
      'MANUAL'
    )
  ),
  investment_subtype text not null default '' check (char_length(btrim(investment_subtype)) <= 60),
  rate_label text not null default '' check (char_length(btrim(rate_label)) <= 60),
  balance_cents integer not null default 0 check (balance_cents >= 0),
  goal_cents integer check (goal_cents is null or goal_cents > 0),
  flavor text not null default 'ceu' check (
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
  is_hidden boolean not null default false,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reserves_user_idx
  on public.reserves (user_id, created_at desc);

create unique index if not exists reserves_user_external_unique_idx
  on public.reserves (user_id, external_source, external_id)
  where external_source is not null and external_id is not null;

drop trigger if exists reserves_set_updated_at on public.reserves;
create trigger reserves_set_updated_at
  before update on public.reserves
  for each row execute function public.set_updated_at();

alter table public.reserves enable row level security;

drop policy if exists "reserves_select_household" on public.reserves;
create policy "reserves_select_household"
  on public.reserves for select
  using (public.same_household(user_id));

drop policy if exists "reserves_insert_own" on public.reserves;
create policy "reserves_insert_own"
  on public.reserves for insert
  with check (auth.uid() = user_id);

drop policy if exists "reserves_update_household" on public.reserves;
create policy "reserves_update_household"
  on public.reserves for update
  using (public.same_household(user_id))
  with check (public.same_household(user_id));

drop policy if exists "reserves_delete_own" on public.reserves;
create policy "reserves_delete_own"
  on public.reserves for delete
  using (auth.uid() = user_id);

-- Grants explícitos alinhados à migration 0005
revoke all on table public.reserves from anon;
grant select, insert, update, delete on table public.reserves to authenticated, service_role;
