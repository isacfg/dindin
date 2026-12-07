-- dindin · Grants explícitos de tabelas e funções no schema public para Data API / PostgREST
-- Em projetos Supabase com privilégios endurecidos por padrão, o role `authenticated`
-- e o role `service_role` precisam de GRANT explícito de DML (SELECT/INSERT/UPDATE/DELETE)
-- nas tabelas protegidas por RLS, enquanto `anon` não deve possuir acesso direto às tabelas.

grant usage on schema public to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Revogar privilégios diretos de `anon` em todas as tabelas do domínio privado
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles,
  public.categories,
  public.cards,
  public.recurrences,
  public.entries,
  public.recurrence_exceptions,
  public.households,
  public.household_members,
  public.pluggy_connections,
  public.pluggy_accounts,
  public.pluggy_category_rules
from anon;

-- ---------------------------------------------------------------------------
-- 2. Conceder DML explícito a `authenticated` e `service_role` (controlado por RLS)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on table
  public.profiles,
  public.categories,
  public.cards,
  public.recurrences,
  public.entries,
  public.recurrence_exceptions,
  public.households,
  public.pluggy_connections,
  public.pluggy_accounts,
  public.pluggy_category_rules
to authenticated, service_role;

-- `household_members` só aceita inserção via RPCs `security definer`
-- (`create_household_with_owner` e `join_household_by_code`), evitando bypass do limite de 2 membros.
grant select, delete on table public.household_members to authenticated;
grant select, insert, update, delete on table public.household_members to service_role;

-- ---------------------------------------------------------------------------
-- 3. Garantir execução das funções auxiliares de RLS e RPCs apenas a papéis autorizados
-- ---------------------------------------------------------------------------
revoke execute on function public.create_household_with_owner(text, text) from public, anon;
revoke execute on function public.join_household_by_code(text) from public, anon;
revoke execute on function public.reassign_and_delete_category(uuid, uuid) from public, anon;

grant execute on function public.current_household_id() to authenticated, service_role;
grant execute on function public.same_household(uuid) to authenticated, service_role;
grant execute on function public.create_household_with_owner(text, text) to authenticated, service_role;
grant execute on function public.join_household_by_code(text) to authenticated, service_role;
grant execute on function public.reassign_and_delete_category(uuid, uuid) to authenticated, service_role;
