-- dindin · Integridade referencial de recorrências e exclusão atômica de categoria

-- ---------------------------------------------------------------------------
-- 1. Resolver conflito entre entries.recurrence_id ON DELETE SET NULL e
--    entries_recurrence_pair_check (que exige recurrence_id e recurrence_month
--    nulos juntos ou preenchidos juntos).
-- ---------------------------------------------------------------------------
alter table public.entries
  drop constraint if exists entries_recurrence_id_fkey;

alter table public.entries
  add constraint entries_recurrence_id_fkey
  foreign key (recurrence_id)
  references public.recurrences (id)
  on delete no action;

create or replace function public.clear_entries_recurrence_before_delete()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.entries
     set recurrence_id = null,
         recurrence_month = null
   where recurrence_id = old.id;
  return old;
end;
$$;

drop trigger if exists recurrences_clear_entries_before_delete on public.recurrences;
create trigger recurrences_clear_entries_before_delete
  before delete on public.recurrences
  for each row execute function public.clear_entries_recurrence_before_delete();

-- ---------------------------------------------------------------------------
-- 2. Reatribuição e exclusão atômica de categoria em transação única sob RLS
-- ---------------------------------------------------------------------------
create or replace function public.reassign_and_delete_category(
  p_category_id uuid,
  p_target_category_id uuid default null
)
returns table (
  deleted boolean,
  moved_entries_count integer
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_entries_moved integer := 0;
  v_recurrences_moved integer := 0;
  v_deleted_count integer := 0;
begin
  if v_user_id is null then
    return query select false, 0;
    return;
  end if;

  if not exists (
    select 1
      from public.categories
     where id = p_category_id
       and user_id = v_user_id
  ) then
    return query select false, 0;
    return;
  end if;

  if p_target_category_id is not null then
    update public.entries
       set category_id = p_target_category_id
     where user_id = v_user_id
       and category_id = p_category_id;
    get diagnostics v_entries_moved = row_count;

    update public.recurrences
       set category_id = p_target_category_id
     where user_id = v_user_id
       and category_id = p_category_id;
    get diagnostics v_recurrences_moved = row_count;
  end if;

  delete from public.categories
   where id = p_category_id
     and user_id = v_user_id;
  get diagnostics v_deleted_count = row_count;

  return query select (v_deleted_count > 0), (v_entries_moved + v_recurrences_moved);
end;
$$;

grant execute on function public.reassign_and_delete_category(uuid, uuid) to authenticated;
