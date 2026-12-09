-- dindin · Apelidos de lançamentos (preservando descrição original do extrato) e regras de nome automático

-- ---------------------------------------------------------------------------
-- 1. Preservar descrição original do extrato bancário em public.entries
-- ---------------------------------------------------------------------------
alter table public.entries
  add column if not exists original_description text;

-- Backfill seguro para lançamentos já importados via Open Finance
update public.entries
   set original_description = description
 where external_source = 'pluggy'
   and original_description is null;

-- ---------------------------------------------------------------------------
-- 2. Permitir regras de apelido (custom_description), categoria, ou ambos
-- ---------------------------------------------------------------------------
alter table public.pluggy_category_rules
  alter column category_id drop not null;

alter table public.pluggy_category_rules
  add column if not exists custom_description text
  check (
    custom_description is null
    or char_length(btrim(custom_description)) between 1 and 120
  );

alter table public.pluggy_category_rules
  drop constraint if exists pluggy_category_rules_action_check;

alter table public.pluggy_category_rules
  add constraint pluggy_category_rules_action_check
  check (category_id is not null or custom_description is not null);
