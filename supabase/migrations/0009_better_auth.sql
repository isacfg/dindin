create schema dindin_auth;
revoke all on schema dindin_auth from public, anon, authenticated;

create table dindin_auth."user" (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null,
  image text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create table dindin_auth.session (
  id uuid primary key default gen_random_uuid(),
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" uuid not null references dindin_auth."user" (id) on delete cascade
);
create index on dindin_auth.session ("userId");

create table dindin_auth.account (
  id uuid primary key default gen_random_uuid(),
  "accountId" text not null,
  "providerId" text not null,
  "userId" uuid not null references dindin_auth."user" (id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  unique ("providerId", "accountId")
);
create index on dindin_auth.account ("userId");

create table dindin_auth.verification (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);
create index on dindin_auth.verification (identifier);

create table dindin_auth."rateLimit" (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);

create table dindin_auth.passkey (
  id uuid primary key default gen_random_uuid(),
  name text,
  "publicKey" text not null,
  "userId" uuid not null references dindin_auth."user" (id) on delete cascade,
  "credentialID" text not null unique,
  counter bigint not null,
  "deviceType" text not null,
  "backedUp" boolean not null,
  transports text,
  "createdAt" timestamptz,
  aaguid text
);
create index on dindin_auth.passkey ("userId");

insert into dindin_auth."user" (id, name, email, "emailVerified", image, "createdAt", "updatedAt")
select id,
  coalesce(nullif(raw_user_meta_data->>'full_name', ''), nullif(raw_user_meta_data->>'name', ''), nullif(email, ''), 'Conta dindin'),
  lower(coalesce(nullif(email, ''), id::text || '@migrated.invalid')),
  email_confirmed_at is not null,
  nullif(raw_user_meta_data->>'avatar_url', ''),
  coalesce(created_at, now()),
  coalesce(updated_at, created_at, now())
from auth.users;

insert into dindin_auth.account ("accountId", "providerId", "userId", password, "createdAt", "updatedAt")
select id::text, 'credential', id, encrypted_password, coalesce(created_at, now()), coalesce(updated_at, created_at, now())
from auth.users
where encrypted_password is not null and encrypted_password <> '';

insert into dindin_auth.account ("accountId", "providerId", "userId", "createdAt", "updatedAt")
select coalesce(nullif(identity_data->>'sub', ''), provider_id), 'google', user_id,
  coalesce(created_at, now()), coalesce(updated_at, created_at, now())
from auth.identities
where provider = 'google';

do $$
declare
  owner_fk record;
begin
  for owner_fk in
    select con.conname, con.conrelid::regclass as table_name, attr.attname as column_name
    from pg_constraint con
    join pg_attribute attr on attr.attrelid = con.conrelid and attr.attnum = con.conkey[1]
    where con.contype = 'f' and con.confrelid = 'auth.users'::regclass
      and con.conrelid in (
        'public.profiles'::regclass, 'public.categories'::regclass, 'public.cards'::regclass,
        'public.recurrences'::regclass, 'public.entries'::regclass, 'public.recurrence_exceptions'::regclass,
        'public.households'::regclass, 'public.household_members'::regclass,
        'public.pluggy_connections'::regclass, 'public.pluggy_accounts'::regclass,
        'public.pluggy_category_rules'::regclass, 'public.reserves'::regclass
      )
  loop
    execute format(
      'alter table %s drop constraint %I, add constraint %I foreign key (%I) references dindin_auth."user" (id) on delete cascade',
      owner_fk.table_name, owner_fk.conname, owner_fk.conname, owner_fk.column_name
    );
  end loop;
end $$;
