create table "dindin_auth"."agentHost" (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "name" text,
  "userId" uuid references "dindin_auth"."user" ("id") on delete cascade,
  "defaultCapabilities" text,
  "publicKey" text,
  "kid" text,
  "jwksUrl" text,
  "enrollmentTokenHash" text,
  "enrollmentTokenExpiresAt" timestamptz,
  "status" text not null,
  "activatedAt" timestamptz,
  "expiresAt" timestamptz,
  "lastUsedAt" timestamptz,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create table "dindin_auth"."agent" (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "name" text not null,
  "userId" uuid references "dindin_auth"."user" ("id") on delete cascade,
  "hostId" uuid not null references "dindin_auth"."agentHost" ("id") on delete cascade,
  "status" text not null,
  "mode" text not null,
  "publicKey" text not null,
  "kid" text,
  "jwksUrl" text,
  "lastUsedAt" timestamptz,
  "activatedAt" timestamptz,
  "expiresAt" timestamptz,
  "metadata" text,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create table "dindin_auth"."agentCapabilityGrant" (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "agentId" uuid not null references "dindin_auth"."agent" ("id") on delete cascade,
  "capability" text not null,
  "deniedBy" uuid references "dindin_auth"."user" ("id") on delete cascade,
  "grantedBy" uuid references "dindin_auth"."user" ("id") on delete cascade,
  "expiresAt" timestamptz,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null,
  "status" text not null,
  "reason" text,
  "constraints" text
);

create table "dindin_auth"."approvalRequest" (
  "id" uuid default pg_catalog.gen_random_uuid() not null primary key,
  "method" text not null,
  "agentId" uuid references "dindin_auth"."agent" ("id") on delete cascade,
  "hostId" uuid references "dindin_auth"."agentHost" ("id") on delete cascade,
  "userId" uuid references "dindin_auth"."user" ("id") on delete cascade,
  "capabilities" text,
  "status" text not null,
  "userCodeHash" text,
  "loginHint" text,
  "bindingMessage" text,
  "clientNotificationToken" text,
  "clientNotificationEndpoint" text,
  "deliveryMode" text,
  "interval" integer not null,
  "lastPolledAt" timestamptz,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null,
  "updatedAt" timestamptz not null
);

create index "agentHost_userId_idx" on "dindin_auth"."agentHost" ("userId");

create index "agentHost_kid_idx" on "dindin_auth"."agentHost" ("kid");

create index "agentHost_enrollmentTokenHash_idx" on "dindin_auth"."agentHost" ("enrollmentTokenHash");

create index "agentHost_status_idx" on "dindin_auth"."agentHost" ("status");

create index "agent_userId_idx" on "dindin_auth"."agent" ("userId");

create index "agent_hostId_idx" on "dindin_auth"."agent" ("hostId");

create index "agent_status_idx" on "dindin_auth"."agent" ("status");

create index "agent_kid_idx" on "dindin_auth"."agent" ("kid");

create index "agentCapabilityGrant_agentId_idx" on "dindin_auth"."agentCapabilityGrant" ("agentId");

create index "agentCapabilityGrant_capability_idx" on "dindin_auth"."agentCapabilityGrant" ("capability");

create index "agentCapabilityGrant_grantedBy_idx" on "dindin_auth"."agentCapabilityGrant" ("grantedBy");

create index "agentCapabilityGrant_status_idx" on "dindin_auth"."agentCapabilityGrant" ("status");

create index "approvalRequest_agentId_idx" on "dindin_auth"."approvalRequest" ("agentId");

create index "approvalRequest_hostId_idx" on "dindin_auth"."approvalRequest" ("hostId");

create index "approvalRequest_userId_idx" on "dindin_auth"."approvalRequest" ("userId");

create index "approvalRequest_status_idx" on "dindin_auth"."approvalRequest" ("status");

create table dindin_auth.cache (
  key text primary key,
  value text not null,
  expires_at timestamptz
);
create index on dindin_auth.cache (expires_at);
