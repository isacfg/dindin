-- dindin · Visão de Casal: Households, RLS compartilhado e convite por código (UC-12 / Ticket #16)

-- ---------------------------------------------------------------------------
-- 1. Tabelas de espaço do casal (máximo 2 membros por household)
-- ---------------------------------------------------------------------------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nosso dindin' check (char_length(btrim(name)) between 1 and 60),
  invite_code text not null unique check (char_length(btrim(invite_code)) between 6 and 12),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now()
);

create index if not exists household_members_household_id_idx
  on public.household_members (household_id);

-- ---------------------------------------------------------------------------
-- 2. Funções auxiliares de vínculo e verificação de mesmo household
-- ---------------------------------------------------------------------------
create or replace function public.current_household_id()
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select hm.household_id
    from public.household_members hm
   where hm.user_id = auth.uid()
   limit 1;
$$;

create or replace function public.same_household(p_target_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    auth.uid() = p_target_user_id
    or exists (
      select 1
        from public.household_members hm_self
        join public.household_members hm_target
          on hm_self.household_id = hm_target.household_id
       where hm_self.user_id = auth.uid()
         and hm_target.user_id = p_target_user_id
    );
$$;

-- Limpa o household automaticamente se o último membro sair
create or replace function public.cleanup_empty_household_after_member_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
      from public.household_members
     where household_id = old.household_id
  ) then
    delete from public.households
     where id = old.household_id;
  end if;
  return old;
end;
$$;

drop trigger if exists household_members_cleanup_empty on public.household_members;
create trigger household_members_cleanup_empty
  after delete on public.household_members
  for each row execute function public.cleanup_empty_household_after_member_delete();

-- Impede em nível de tabela que qualquer household ultrapasse 2 membros
create or replace function public.enforce_household_max_two_members()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member_count integer;
begin
  perform 1
    from public.households h
   where h.id = new.household_id
     for update;

  select count(*)
    into v_member_count
    from public.household_members hm
   where hm.household_id = new.household_id;

  if v_member_count >= 2 then
    raise exception 'HOUSEHOLD_FULL';
  end if;

  return new;
end;
$$;

drop trigger if exists household_members_max_two on public.household_members;
create trigger household_members_max_two
  before insert on public.household_members
  for each row execute function public.enforce_household_max_two_members();

-- ---------------------------------------------------------------------------
-- 3. RPCs atômicas para criar household com owner e entrar por código (limite de 2 membros)
-- ---------------------------------------------------------------------------
create or replace function public.create_household_with_owner(
  p_name text,
  p_invite_code text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_name text := coalesce(nullif(btrim(p_name), ''), 'Nosso dindin');
  v_invite_code text := upper(btrim(coalesce(p_invite_code, '')));
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if exists (
    select 1
      from public.household_members
     where user_id = v_user_id
  ) then
    raise exception 'ALREADY_IN_HOUSEHOLD';
  end if;

  insert into public.households (name, invite_code, created_by)
  values (v_name, v_invite_code, v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, v_user_id, 'owner');

  return v_household_id;
end;
$$;

grant execute on function public.create_household_with_owner(text, text) to authenticated;

create or replace function public.join_household_by_code(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if exists (
    select 1
      from public.household_members
     where user_id = v_user_id
  ) then
    raise exception 'ALREADY_IN_HOUSEHOLD';
  end if;

  select h.id
    into v_household_id
    from public.households h
   where upper(btrim(h.invite_code)) = upper(btrim(p_invite_code))
   for update;

  if v_household_id is null then
    return null;
  end if;

  select count(*)
    into v_member_count
    from public.household_members
   where household_id = v_household_id;

  if v_member_count >= 2 then
    raise exception 'HOUSEHOLD_FULL';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, v_user_id, 'member');

  return v_household_id;
end;
$$;

grant execute on function public.join_household_by_code(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. RLS em households e household_members
-- ---------------------------------------------------------------------------
alter table public.households enable row level security;
alter table public.household_members enable row level security;

drop policy if exists "households_select_member" on public.households;
create policy "households_select_member"
  on public.households for select
  using (id = public.current_household_id());

drop policy if exists "households_insert_owner" on public.households;
create policy "households_insert_owner"
  on public.households for insert
  with check (created_by = auth.uid());

drop policy if exists "households_update_owner" on public.households;
create policy "households_update_owner"
  on public.households for update
  using (
    id = public.current_household_id()
    and exists (
      select 1
        from public.household_members hm
       where hm.household_id = households.id
         and hm.user_id = auth.uid()
         and hm.role = 'owner'
    )
  )
  with check (
    id = public.current_household_id()
    and exists (
      select 1
        from public.household_members hm
       where hm.household_id = households.id
         and hm.user_id = auth.uid()
         and hm.role = 'owner'
    )
  );

drop policy if exists "households_delete_owner" on public.households;
create policy "households_delete_owner"
  on public.households for delete
  using (
    id = public.current_household_id()
    and exists (
      select 1
        from public.household_members hm
       where hm.household_id = households.id
         and hm.user_id = auth.uid()
         and hm.role = 'owner'
    )
  );

drop policy if exists "household_members_select_same" on public.household_members;
create policy "household_members_select_same"
  on public.household_members for select
  using (household_id = public.current_household_id() or user_id = auth.uid());

drop policy if exists "household_members_insert_self" on public.household_members;

drop policy if exists "household_members_delete_self" on public.household_members;
create policy "household_members_delete_self"
  on public.household_members for delete
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 5. Políticas RLS compartilhadas para leitura do casal e edição conjunta de entries e recorrências
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_household" on public.profiles;
create policy "profiles_select_household"
  on public.profiles for select
  using (public.same_household(user_id));

drop policy if exists "categories_select_own" on public.categories;
drop policy if exists "categories_select_household" on public.categories;
create policy "categories_select_household"
  on public.categories for select
  using (public.same_household(user_id));

drop policy if exists "cards_select_own" on public.cards;
drop policy if exists "cards_select_household" on public.cards;
create policy "cards_select_household"
  on public.cards for select
  using (public.same_household(user_id));

drop policy if exists "entries_select_own" on public.entries;
drop policy if exists "entries_select_household" on public.entries;
create policy "entries_select_household"
  on public.entries for select
  using (public.same_household(user_id));

drop policy if exists "entries_insert_own" on public.entries;
drop policy if exists "entries_insert_household" on public.entries;
create policy "entries_insert_household"
  on public.entries for insert
  with check (public.same_household(user_id));

drop policy if exists "entries_update_own" on public.entries;
drop policy if exists "entries_update_household" on public.entries;
create policy "entries_update_household"
  on public.entries for update
  using (public.same_household(user_id))
  with check (public.same_household(user_id));

drop policy if exists "entries_delete_own" on public.entries;
drop policy if exists "entries_delete_household" on public.entries;
create policy "entries_delete_household"
  on public.entries for delete
  using (public.same_household(user_id));

drop policy if exists "recurrences_select_own" on public.recurrences;
drop policy if exists "recurrences_select_household" on public.recurrences;
create policy "recurrences_select_household"
  on public.recurrences for select
  using (public.same_household(user_id));

drop policy if exists "recurrences_insert_own" on public.recurrences;
drop policy if exists "recurrences_insert_household" on public.recurrences;
create policy "recurrences_insert_household"
  on public.recurrences for insert
  with check (public.same_household(user_id));

drop policy if exists "recurrences_update_own" on public.recurrences;
drop policy if exists "recurrences_update_household" on public.recurrences;
create policy "recurrences_update_household"
  on public.recurrences for update
  using (public.same_household(user_id))
  with check (public.same_household(user_id));

drop policy if exists "recurrences_delete_own" on public.recurrences;
drop policy if exists "recurrences_delete_household" on public.recurrences;
create policy "recurrences_delete_household"
  on public.recurrences for delete
  using (public.same_household(user_id));

drop policy if exists "recurrence_exceptions_select_own" on public.recurrence_exceptions;
drop policy if exists "recurrence_exceptions_select_household" on public.recurrence_exceptions;
create policy "recurrence_exceptions_select_household"
  on public.recurrence_exceptions for select
  using (public.same_household(user_id));

drop policy if exists "recurrence_exceptions_insert_own" on public.recurrence_exceptions;
drop policy if exists "recurrence_exceptions_insert_household" on public.recurrence_exceptions;
create policy "recurrence_exceptions_insert_household"
  on public.recurrence_exceptions for insert
  with check (public.same_household(user_id));

drop policy if exists "recurrence_exceptions_update_own" on public.recurrence_exceptions;
drop policy if exists "recurrence_exceptions_update_household" on public.recurrence_exceptions;
create policy "recurrence_exceptions_update_household"
  on public.recurrence_exceptions for update
  using (public.same_household(user_id))
  with check (public.same_household(user_id));

drop policy if exists "recurrence_exceptions_delete_own" on public.recurrence_exceptions;
drop policy if exists "recurrence_exceptions_delete_household" on public.recurrence_exceptions;
create policy "recurrence_exceptions_delete_household"
  on public.recurrence_exceptions for delete
  using (public.same_household(user_id));
