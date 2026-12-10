create table profiles (
  user_id text not null primary key references "user" (id) on delete cascade,
  display_name text not null default '' check (length(trim(display_name)) <= 80),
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
  created_at text not null,
  updated_at text not null
);

create table households (
  id text not null primary key,
  name text not null default 'Nosso dindin' check (length(trim(name)) between 1 and 60),
  invite_code text not null unique check (length(trim(invite_code)) between 6 and 12),
  created_by text not null references "user" (id) on delete cascade,
  created_at text not null
);

create table household_members (
  household_id text not null references households (id) on delete cascade,
  user_id text not null primary key references "user" (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at text not null
);

create table categories (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  name_key text not null,
  name text not null check (length(trim(name)) between 1 and 40),
  icon text not null check (length(trim(icon)) between 1 and 40),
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
  is_default integer not null default 0,
  sort_order integer not null default 0,
  created_at text not null,
  updated_at text not null
);

create table cards (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  name_key text not null,
  name text not null check (length(trim(name)) between 1 and 40),
  color text not null check (
    color in ('goiaba', 'maracuja', 'ceu', 'acai', 'cupuacu', 'grafite')
  ),
  created_at text not null,
  updated_at text not null
);

create table recurrences (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_cents integer not null check (amount_cents > 0),
  description text not null check (length(trim(description)) between 1 and 120),
  category_id text references categories (id) on delete restrict,
  card_id text references cards (id) on delete set null,
  day_of_month integer not null check (day_of_month between 1 and 31),
  start_month text not null check ((start_month glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]' and substr(start_month, 6) between '01' and '12')),
  end_month text check (
    end_month is null
    or (
      (end_month glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]' and substr(end_month, 6) between '01' and '12')
      and end_month >= start_month
    )
  ),
  created_at text not null,
  updated_at text not null,
  constraint recurrences_kind_fields_check check (
    (kind = 'expense' and category_id is not null)
    or (kind = 'income' and category_id is null and card_id is null)
  )
);

create table pluggy_connections (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  pluggy_item_id text not null check (length(trim(pluggy_item_id)) between 1 and 120),
  label text not null check (length(trim(label)) between 1 and 60),
  institution_name text not null default '' check (length(trim(institution_name)) <= 80),
  pluggy_client_id text not null check (length(trim(pluggy_client_id)) between 1 and 120),
  encrypted_client_secret text not null,
  secret_iv text not null,
  status text not null default 'active' check (status in ('active', 'syncing', 'error')),
  last_synced_at text,
  last_error text,
  created_at text not null,
  updated_at text not null,
  constraint pluggy_connections_user_item_unique unique (user_id, pluggy_item_id)
);

create table pluggy_accounts (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  connection_id text not null references pluggy_connections (id) on delete cascade,
  pluggy_account_id text not null check (length(trim(pluggy_account_id)) between 1 and 120),
  type text not null check (type in ('BANK', 'CREDIT')),
  subtype text not null default '',
  name text not null check (length(trim(name)) between 1 and 80),
  number_mask text not null default '',
  balance_cents integer not null default 0,
  currency_code text not null default 'BRL',
  card_id text references cards (id) on delete set null,
  sync_enabled integer not null default 1,
  created_at text not null,
  updated_at text not null,
  constraint pluggy_accounts_user_account_unique unique (user_id, pluggy_account_id)
);

create table pluggy_category_rules (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  match_pattern text not null check (length(trim(match_pattern)) between 2 and 80),
  match_key text not null,
  category_id text references categories (id) on delete cascade,
  custom_description text check (custom_description is null or length(trim(custom_description)) between 1 and 120),
  created_at text not null,
  check (category_id is not null or custom_description is not null)
);

create table entries (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_cents integer not null check (amount_cents > 0),
  occurred_on text not null,
  competencia text not null check ((competencia glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]' and substr(competencia, 6) between '01' and '12')),
  description text not null check (length(trim(description)) between 1 and 120),
  category_id text references categories (id) on delete restrict,
  card_id text references cards (id) on delete set null,
  recurrence_id text references recurrences (id),
  recurrence_month text check (
    recurrence_month is null
    or (recurrence_month glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]' and substr(recurrence_month, 6) between '01' and '12')
  ),
  original_description text,
  external_source text,
  external_id text,
  is_ignored integer not null default 0,
  ignore_reason text,
  manual_override integer not null default 0,
  pluggy_account_id text references pluggy_accounts(id) on delete set null,
  pluggy_bill_id text,
  payable text,
  created_at text not null,
  updated_at text not null,
  constraint entries_kind_fields_check check (
    (kind = 'expense' and category_id is not null)
    or (kind = 'income' and category_id is null and card_id is null)
  ),
  constraint entries_payable_valid check (
    payable is null or (
      json_valid(payable)
      and json_type(payable) = 'object'
      and json_type(payable, '$.dueOn') is 'text'
      and coalesce(json_type(payable, '$.purchasedOn'), '') in ('text', 'null')
      and coalesce(json_type(payable, '$.paidOn'), '') in ('text', 'null')
      and json_type(payable, '$.note') is 'text'
      and kind = 'expense' and card_id is null and recurrence_id is null
      and external_source is null and is_ignored = 0
      and occurred_on = coalesce(json_extract(payable, '$.paidOn'), json_extract(payable, '$.dueOn'))
      and competencia = substr(occurred_on, 1, 7)
    )
  ),
  constraint entries_recurrence_pair_check check (
    (recurrence_id is null and recurrence_month is null)
    or (recurrence_id is not null and recurrence_month is not null)
  )
);

create table recurrence_exceptions (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  recurrence_id text not null references recurrences (id) on delete cascade,
  competencia text not null check ((competencia glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]' and substr(competencia, 6) between '01' and '12')),
  action text not null check (action in ('skip', 'override')),
  override_entry_id text references entries (id) on delete set null,
  created_at text not null,
  constraint recurrence_exceptions_unique_month unique (recurrence_id, competencia)
);

create table reserves (
  id text not null primary key,
  user_id text not null references "user" (id) on delete cascade,
  connection_id text references pluggy_connections (id) on delete set null,
  external_source text check (external_source is null or external_source in ('pluggy')),
  external_id text,
  name text not null check (length(trim(name)) between 1 and 80),
  custom_name text check (custom_name is null or length(trim(custom_name)) between 1 and 80),
  institution_name text not null default '' check (length(trim(institution_name)) <= 80),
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
  investment_subtype text not null default '' check (length(trim(investment_subtype)) <= 60),
  rate_label text not null default '' check (length(trim(rate_label)) <= 60),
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
  is_hidden integer not null default 0,
  synced_at text,
  created_at text not null,
  updated_at text not null
);

create index household_members_household_idx on household_members(household_id);
create unique index categories_user_name_idx on categories(user_id, name_key);
create index categories_user_sort_idx on categories(user_id, sort_order, created_at);
create unique index cards_user_name_idx on cards(user_id, name_key);
create index recurrences_user_idx on recurrences(user_id, start_month, end_month);
create index recurrences_category_idx on recurrences(category_id);
create index recurrences_card_idx on recurrences(card_id);
create index pluggy_connections_item_idx on pluggy_connections(pluggy_item_id);
create index pluggy_accounts_connection_idx on pluggy_accounts(connection_id);
create unique index pluggy_category_rules_match_idx on pluggy_category_rules(user_id, match_key);
create index pluggy_category_rules_category_idx on pluggy_category_rules(category_id);
create unique index entries_recurrence_month_idx on entries(recurrence_id, recurrence_month);
create unique index entries_external_idx on entries(user_id, external_source, external_id);
create index entries_user_month_idx on entries(user_id, competencia, occurred_on desc, created_at desc);
create index entries_user_date_idx on entries(user_id, occurred_on desc, created_at desc);
create index entries_user_payable_idx on entries(user_id, id) where payable is not null;
create index entries_category_idx on entries(category_id);
create index entries_card_idx on entries(card_id);
create index entries_pluggy_account_idx on entries(pluggy_account_id);
create index recurrence_exceptions_user_month_idx on recurrence_exceptions(user_id, competencia);
create index reserves_user_idx on reserves(user_id, balance_cents desc);
create index reserves_connection_idx on reserves(connection_id);
create unique index reserves_external_idx on reserves(user_id, external_source, external_id);

create trigger household_capacity before insert on household_members
when (select count(*) from household_members where household_id = new.household_id) >= 2
begin
  select raise(abort, 'HOUSEHOLD_FULL');
end;

create trigger remove_empty_household after delete on household_members
when not exists (select 1 from household_members where household_id = old.household_id)
begin
  delete from households where id = old.household_id;
end;

create trigger unlink_recurrence before delete on recurrences
begin
  update entries set recurrence_id = null, recurrence_month = null where recurrence_id = old.id;
end;
