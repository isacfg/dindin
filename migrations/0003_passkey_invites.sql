create table passkey_invites (
  token_hash text not null primary key,
  email text not null unique,
  expires_at integer not null
);
