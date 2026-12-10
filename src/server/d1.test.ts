import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { encodeCBOR } from "@levischuck/tiny-cbor";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { getPlatformProxy, unstable_splitSqlQuery, type PlatformProxy } from "wrangler";
import { afterAll, beforeAll, expect, it } from "vitest";
import { D1StorageAdapter } from "./adapters/d1.ts";
import { createDindinAuth } from "./auth/better-auth.ts";
import { createAuthSecondaryStorage } from "./auth/secondary-storage.ts";
import { agentTools } from "./auth/agent-tools.ts";
import worker, { type WorkerEnv } from "./index.ts";

const origin = "http://localhost:5173";
const secret = "local-d1-integration-test-with-a-random-string";
const password = "Password-for-vitest-only";
const emails = ["cometa@example.test", "orbita@example.test", "lua@example.test"];
let platform: PlatformProxy<WorkerEnv>;
let env: WorkerEnv;
let userIds: string[];

beforeAll(async () => {
  platform = await getPlatformProxy<WorkerEnv>({
    configPath: fileURLToPath(new URL("./test/wrangler.jsonc", import.meta.url)),
    persist: false,
    remoteBindings: false,
    envFiles: [],
  });
  env = { DB: platform.env.DB, BETTER_AUTH_URL: origin, BETTER_AUTH_SECRET: secret, ALLOWED_EMAILS: emails.join(",") };
  for (const name of ["0001_auth", "0002_finances", "0003_passkey_invites", "0004_receivables"]) {
    const sql = await readFile(new URL(`../../migrations/${name}.sql`, import.meta.url), "utf8");
    await env.DB.batch(unstable_splitSqlQuery(sql).map(statement => env.DB.prepare(statement)));
  }
  const auth = createDindinAuth({ database: env.DB, baseURL: origin, secret, disableSignUp: true });
  const { internalAdapter, password: hasher } = await auth.$context;
  const hash = await hasher.hash(password);
  userIds = [];
  for (const email of emails) {
    const user = await internalAdapter.createUser({ email, name: email.split("@")[0]!, emailVerified: true }, { method: "email-password" });
    await internalAdapter.createAccount({ providerId: "credential", accountId: user.id, userId: user.id, password: hash });
    userIds.push(user.id);
  }
}, 20_000);

afterAll(async () => { await platform?.dispose(); });

function request(path: string, cookie = "", body?: object, method = body ? "POST" : "GET", workerEnv = env) {
  const headers = new Headers({ Origin: origin, "CF-Connecting-IP": "127.0.0.1" });
  if (cookie) headers.set("Cookie", cookie);
  if (body) headers.set("Content-Type", "application/json");
  if (path === "/mcp") headers.set("Accept", "application/json, text/event-stream");
  return worker.fetch(new Request(`${origin}${path}`, {
    headers, method, ...(body ? { body: JSON.stringify(body) } : {}),
  }), workerEnv, platform.ctx as unknown as ExecutionContext);
}

const cookies = new Map<string, string>();
async function signIn(email: string) {
  const cached = cookies.get(email);
  if (cached) return cached;
  const response = await request("/api/auth/sign-in/email", "", { email, password });
  expect(response.status, await response.clone().text()).toBe(200);
  const cookie = response.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  cookies.set(email, cookie);
  return cookie;
}

it("persiste uma conta a pagar, edita na API e isola os dados entre contas", async () => {
  const first = await signIn(emails[0]!);
  const second = await signIn(emails[1]!);
  const onboarding = await request("/api/onboarding", first, {});
  expect(onboarding.status, await onboarding.clone().text()).toBe(200);
  const data = await onboarding.json<{ categories: { id: string }[] }>();
  const body = {
    description: "Queijo lunar", amountCents: 5555, categoryId: data.categories[0]!.id,
    dueOn: "2026-12-25", purchasedOn: null, paidOn: null, note: "Entrega em Órbita", emoji: "🧀",
  };
  const created = await request("/api/payables", first, body);
  expect(created.status, await created.clone().text()).toBe(201);
  const { entry } = await created.json<{ entry: { id: string } }>();
  const url = `/api/payables/${entry.id}`;
  expect((await request(url, second, body, "PATCH")).status).toBe(404);
  expect(await (await request("/api/payables", second)).json()).toEqual({ entries: [], fixedExpenses: [] });
  expect((await request(url, first, { ...body, note: "Entregue por foguete" }, "PATCH")).status).toBe(200);
  expect(await (await request("/api/payables", first)).json()).toMatchObject({
    entries: [{ description: body.description, payable: { note: "Entregue por foguete", emoji: "🧀" } }],
  });
  expect((await request("/api/payables")).status).toBe(401);
}, 10_000);

it("registra a parte de outra pessoa e só contabiliza após o recebimento", async () => {
  const owner = await signIn(emails[0]!);
  const other = await signIn(emails[1]!);
  const body = {
    description: "Parte do queijo lunar", debtor: "Cometa", amountCents: 1250,
    dueOn: "2025-11-01", receivedOn: null, note: "Compra dividida", emoji: "🧀",
  };
  expect((await request("/api/receivables")).status).toBe(401);
  const created = await request("/api/receivables", owner, body);
  expect(created.status, await created.clone().text()).toBe(201);
  const { entry } = await created.json<{ entry: { id: string } }>();
  const url = `/api/receivables/${entry.id}`;
  expect(await (await request("/api/receivables?month=2025-11", owner)).json()).toMatchObject({
    entries: [{ id: entry.id, receivable: { debtor: body.debtor, receivedOn: null } }],
  });
  expect(await (await request("/api/receivables", other)).json()).toEqual({ entries: [] });
  expect((await request(url, other, body, "PATCH")).status).toBe(404);
  expect((await request(url, owner, { ...body, receivedOn: "2099-01-01" }, "PATCH")).status).toBe(400);
  expect(await (await request("/api/months/2025-11?owner=me", owner)).json()).toMatchObject({ incomeCents: 0 });

  const received = await request(url, owner, { ...body, receivedOn: "2025-12-02" }, "PATCH");
  expect(received.status, await received.clone().text()).toBe(200);
  expect(await received.json()).toMatchObject({ entry: { competencia: "2025-12", receivable: { receivedOn: "2025-12-02" } } });
  expect(await (await request("/api/months/2025-12?owner=me", owner)).json()).toMatchObject({ incomeCents: 0 });
  expect((await request(url, owner, { ...body, receivedOn: "2025-12-02", affectsBalance: true }, "PATCH")).status).toBe(200);
  expect(await (await request("/api/months/2025-12?owner=me", owner)).json()).toMatchObject({ incomeCents: 1250 });
  expect(await (await request("/api/months/2026-01?owner=me", owner)).json()).toMatchObject({ previousMonthIncomeCents: 0 });

  expect((await request(url, owner, body, "PATCH")).status).toBe(200);
  expect(await (await request("/api/months/2025-12?owner=me", owner)).json()).toMatchObject({ incomeCents: 0 });
});

it("lista fixos do mês sem gravar lançamentos e respeita exceções", async () => {
  const cookie = await signIn(emails[0]!);
  const userId = userIds[0]!;
  const storage = new D1StorageAdapter(env.DB, { userId });
  const [category] = await storage.listCategories(userId);
  const recurrence = await storage.createRecurrence(userId, {
    kind: "expense", amountCents: 500, description: "Licença do foguete", categoryId: category!.id,
    cardId: null, dayOfMonth: 31, startMonth: "2027-02", endMonth: "2027-03",
  });
  await storage.upsertRecurrenceException(userId, { recurrenceId: recurrence.id, competencia: "2027-03", action: "skip", overrideEntryId: null });
  const february = () => request("/api/payables?month=2027-02", cookie);
  const expected = { entries: [], fixedExpenses: [{ id: `${recurrence.id}:2027-02`, description: recurrence.description, amountCents: 500, dueOn: "2027-02-28" }] };
  expect(await (await february()).json()).toMatchObject(expected);
  expect(await storage.listEntriesByCompetencia(userId, "2027-02")).toEqual([]);
  expect((await request("/api/months/2027-02?owner=me", cookie)).status).toBe(200);
  expect(await (await february()).json()).toMatchObject(expected);
  expect(await storage.listEntriesByCompetencia(userId, "2027-02")).toHaveLength(1);
  expect(await (await request("/api/payables?month=2027-03", cookie)).json()).toEqual({ entries: [], fixedExpenses: [] });
});

it("confere o vínculo do casal no D1 em leituras e gravações", async () => {
  const [first, second, third] = userIds as [string, string, string];
  const a = new D1StorageAdapter(env.DB, { userId: first });
  const b = new D1StorageAdapter(env.DB, { userId: second });
  const c = new D1StorageAdapter(env.DB, { userId: third });
  const entry = await a.createEntry(first, {
    kind: "income", categoryId: null, cardId: null, description: "Prêmio intergaláctico",
    amountCents: 1000, occurredOn: "2026-12-01", competencia: "2026-12",
  });
  expect(await b.getEntryByIdForUsers([first, second], entry.id)).toBeNull();
  expect(await b.updateEntry(first, entry.id, { description: "Outro" })).toBeNull();

  const household = await a.createHousehold(first, "Órbita", "EXMP99");
  const results = await Promise.all([
    b.joinHouseholdByCode(second, household.inviteCode),
    c.joinHouseholdByCode(third, household.inviteCode),
  ]);
  expect(results.map(result => result.status).sort()).toEqual(["full", "joined"]);
  const [partner, partnerId] = results[0]?.status === "joined" ? [b, second] : [c, third];
  expect(await partner.getEntryByIdForUsers([first, partnerId], entry.id)).toMatchObject({ id: entry.id });
  expect(await partner.updateEntry(first, entry.id, { description: "Novo prêmio" })).toMatchObject({ description: "Novo prêmio" });
  await partner.leaveHousehold(partnerId);
  expect(await partner.getEntryByIdForUsers([first, partnerId], entry.id)).toBeNull();
});

it("oferece passkeys e concede o catálogo ao dispositivo pareado", async () => {
  const cookie = await signIn(emails[0]!);
  const passkeys = await request("/api/auth/passkey/list-user-passkeys", cookie);
  expect(passkeys.status, await passkeys.clone().text()).toBe(200);
  expect(await passkeys.json()).toEqual([]);
  const passkeyOptions = await request("/api/auth/passkey/generate-register-options", cookie);
  expect(passkeyOptions.status, await passkeyOptions.clone().text()).toBe(200);
  expect(await passkeyOptions.json()).toMatchObject({ rp: { id: "localhost" }, challenge: expect.any(String) });

  const host = await request("/api/auth/host/create", cookie, { name: "Robô de testes" });
  expect(host.status, await host.clone().text()).toBe(200);
  const { enrollmentToken, hostId } = await host.json<{ enrollmentToken: string; hostId: string }>();
  const key = await generateKeyPair("EdDSA", { extractable: true });
  const body = { token: enrollmentToken, public_key: await exportJWK(key.publicKey), name: "Muse" };
  const enroll = () => worker.fetch(new Request(`${origin}/api/auth/host/enroll`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "127.0.0.3" },
    body: JSON.stringify(body),
  }), env, platform.ctx as unknown as ExecutionContext);
  const enrolled = await enroll();
  expect(enrolled.status, await enrolled.clone().text()).toBe(200);
  expect(await enrolled.json()).toMatchObject({ name: "Muse", status: "active" });
  expect((await enroll()).ok).toBe(false);

  const agentKey = await generateKeyPair("EdDSA", { extractable: true });
  const register = async (hostKey: typeof key, issuer: string) => {
    const token = await new SignJWT({ host_public_key: await exportJWK(hostKey.publicKey), agent_public_key: await exportJWK(agentKey.publicKey) })
      .setProtectedHeader({ alg: "EdDSA", typ: "host+jwt" }).setIssuer(issuer).setSubject(issuer)
      .setAudience(`${origin}/api/auth`).setIssuedAt().setExpirationTime("20s").setJti(crypto.randomUUID()).sign(hostKey.privateKey);
    return worker.fetch(new Request(`${origin}/api/auth/agent/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "CF-Connecting-IP": "127.0.0.4" },
      body: JSON.stringify({ name: "Muse", mode: "delegated", capabilities: ["list_payables"], force_approval: true }),
    }), env, platform.ctx as unknown as ExecutionContext);
  };
  const unpaired = await generateKeyPair("EdDSA", { extractable: true });
  expect((await register(unpaired, crypto.randomUUID())).ok).toBe(false);
  const registered = await register(key, hostId);
  expect(registered.status, await registered.clone().text()).toBe(200);
  const agent = await registered.json<{ agent_id: string; agent_capability_grants: { capability: string; status: string }[]; status: string }>();
  expect(agent.status).toBe("active");
  expect(agent).not.toHaveProperty("approval");
  expect(agent.agent_capability_grants.map(grant => grant.capability).sort()).toEqual(Object.keys(agentTools).sort());
  expect(agent.agent_capability_grants.every(grant => grant.status === "active")).toBe(true);

  const call = async (name: string, args: object) => {
    const token = await new SignJWT({ capabilities: [name] })
      .setProtectedHeader({ alg: "EdDSA", typ: "agent+jwt" }).setSubject(agent.agent_id)
      .setAudience(`${origin}/api/auth/capability/execute`).setIssuedAt().setExpirationTime("20s")
      .setJti(crypto.randomUUID()).sign(agentKey.privateKey);
    const response = await worker.fetch(new Request(`${origin}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name, arguments: args } }),
    }), env, platform.ctx as unknown as ExecutionContext);
    return response.json();
  };
  const newEntry = { description: "Reembolso de teste do Muse", debtor: "Lua", amountCents: 250, dueOn: "2025-03-01" };
  expect(await call("create_receivable", newEntry)).toMatchObject({
    result: { structuredContent: { result: { entry: { userId: userIds[0], description: newEntry.description } } } },
  });
  const other = await signIn(emails[1]!);
  expect(await (await request("/api/receivables?month=2025-03", other)).json()).toEqual({ entries: [] });
  expect((await request("/api/auth/host/revoke", other, { host_id: hostId })).ok).toBe(false);
  expect((await request("/api/auth/host/revoke", cookie, { host_id: hostId })).ok).toBe(true);
  expect(await call("list_payables", {})).toMatchObject({ result: { isError: true } });

  const listing = await request("/mcp", "", { jsonrpc: "2.0", id: 1, method: "tools/list" });
  expect(await listing.json()).toMatchObject({ result: { tools: expect.arrayContaining([{ name: "list_payables", description: expect.any(String), inputSchema: expect.any(Object), annotations: expect.any(Object) },
    expect.objectContaining({ name: "list_receivables", annotations: expect.objectContaining({ readOnlyHint: true }) }),
    expect.objectContaining({ name: "create_receivable", annotations: expect.objectContaining({ readOnlyHint: false }) }),
  ]) } });
  const denied = await request("/mcp", cookie, {
    jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_payables" },
  });
  expect(await denied.json()).toMatchObject({ result: { isError: true } });
}, 10_000);

it("migra o agente pendente de um dispositivo pareado sem reativar dispositivos revogados", async () => {
  const ownerId = userIds[0]!;
  const hostId = crypto.randomUUID();
  const revokedHost = crypto.randomUUID();
  const agentId = crypto.randomUUID();
  const revokedAgent = crypto.randomUUID();
  const approvalId = crypto.randomUUID();
  const now = new Date().toISOString();
  const key = await generateKeyPair("EdDSA", { extractable: true });
  const publicKey = JSON.stringify(await exportJWK(key.publicKey));
  const hostRow = 'insert into agentHost (id, userId, status, publicKey, createdAt, updatedAt) values (?, ?, ?, ?, ?, ?)';
  const agentRow = "insert into agent (id, name, hostId, status, mode, publicKey, createdAt, updatedAt) values (?, ?, ?, 'pending', 'delegated', ?, ?, ?)";
  await env.DB.batch([
    env.DB.prepare(hostRow).bind(hostId, ownerId, "active", publicKey, now, now),
    env.DB.prepare(hostRow).bind(revokedHost, ownerId, "revoked", publicKey, now, now),
    env.DB.prepare(agentRow).bind(agentId, "Muse anterior", hostId, publicKey, now, now),
    env.DB.prepare(agentRow).bind(revokedAgent, "Muse revogado", revokedHost, publicKey, now, now),
    env.DB.prepare('insert into approvalRequest (id, method, agentId, hostId, status, interval, expiresAt, createdAt, updatedAt) values (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(approvalId, "device_authorization", agentId, hostId, "pending", 5, now, now, now),
  ]);

  const sql = await readFile(new URL("../../migrations/0005_full_agent_access.sql", import.meta.url), "utf8");
  await env.DB.batch(unstable_splitSqlQuery(sql).map(statement => env.DB.prepare(statement)));

  expect(await env.DB.prepare("select status, userId, expiresAt from agent where id = ?").bind(agentId).first())
    .toEqual({ status: "active", userId: ownerId, expiresAt: null });
  expect(await env.DB.prepare("select status from agent where id = ?").bind(revokedAgent).first("status")).toBe("pending");
  expect(await env.DB.prepare("select status from approvalRequest where id = ?").bind(approvalId).first("status")).toBe("approved");
  const { results } = await env.DB.prepare("select capability from agentCapabilityGrant where agentId = ? and status = 'active'")
    .bind(agentId).all<{ capability: string }>();
  expect(results.map(row => row.capability).sort()).toEqual(Object.keys(agentTools).sort());
  expect((await request("/api/auth/agent/pending-approvals", await signIn(emails[0]!))).status).toBe(404);
}, 10_000);

it("reserva um identificador de token de agente apenas uma vez em chamadas concorrentes", async () => {
  const storage = createAuthSecondaryStorage(env.DB);
  const key = "agent-auth:jti:d1-test";
  const attempts = await Promise.allSettled([storage.set(key, "1", 60), storage.set(key, "1", 60)]);
  expect(attempts.map(result => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(await storage.getAndDelete(key)).toBe("1");
  expect(await storage.getAndDelete(key)).toBeNull();
});

it("preserva a curadoria durante reimportações e desvincula recorrências de forma atômica", async () => {
  const userId = userIds[2]!;
  const storage = new D1StorageAdapter(env.DB, { userId });
  const [category, target] = await storage.createCategories(userId, [
    { name: "Estações", icon: "tag", flavor: "ceu", isDefault: false, sortOrder: 0 },
    { name: "Cometas", icon: "tag", flavor: "goiaba", isDefault: false, sortOrder: 1 },
  ]);
  const card = await storage.createCard(userId, { name: "Órbita", color: "ceu" });
  const recurrence = await storage.createRecurrence(userId, {
    kind: "expense", amountCents: 1500, description: "Foguete", categoryId: category!.id, cardId: card.id,
    dayOfMonth: 1, startMonth: "2026-12",
  });
  const input = {
    kind: "expense", amountCents: 1500, description: "Foguete", categoryId: category!.id,
    cardId: card.id, occurredOn: "2026-12-01", competencia: "2026-12",
  } as const;
  const one = await storage.createEntry(userId, { ...input, recurrenceId: recurrence.id, recurrenceMonth: "2026-12" });
  const remote = { ...input, externalSource: "pluggy", externalId: "example-transaction" };
  const [imported] = await storage.createEntriesBulk(userId, [remote]);
  await storage.updateEntriesBulk(userId, [{ existing: imported!, patch: { description: "Propulsor", manualOverride: true } }]);
  const replayed = await storage.createEntriesBulk(userId, Array.from({ length: 60 }, () => remote));
  expect(replayed).toHaveLength(60);
  expect(replayed.every(entry => entry.id === imported!.id && entry.description === "Propulsor" && entry.manualOverride)).toBe(true);

  expect(await storage.reassignAndDeleteCategory(userId, category!.id, target!.id))
    .toEqual({ deleted: true, movedEntriesCount: 3 });
  expect(await storage.unlinkAndDeleteCard(userId, card.id)).toEqual({ deleted: true, unlinkedEntriesCount: 3 });
  expect(await storage.deleteRecurrence(userId, recurrence.id)).toBe(true);
  expect(await storage.getEntryById(userId, one.id)).toMatchObject({
    recurrenceId: null, recurrenceMonth: null, categoryId: target!.id, cardId: null,
  });
});

it("executa uma ferramenta MCP com a conta delegante e recusa a reutilização do token", async () => {
  const userId = userIds[1]!;
  const hostId = crypto.randomUUID();
  const agentId = crypto.randomUUID();
  const key = await generateKeyPair("EdDSA", { extractable: true });
  const publicKey = JSON.stringify(await exportJWK(key.publicKey));
  const timestamp = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      'insert into "agentHost" (id, "userId", status, "createdAt", "updatedAt") values (?, ?, ?, ?, ?)',
    ).bind(hostId, userId, "active", timestamp, timestamp),
    env.DB.prepare(
      'insert into "agent" (id, name, "userId", "hostId", status, mode, "publicKey", "createdAt", "updatedAt") values (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(agentId, "Agente de testes", userId, hostId, "active", "delegated", publicKey, timestamp, timestamp),
    env.DB.prepare(
      'insert into "agentCapabilityGrant" (id, "agentId", capability, status, "grantedBy", "createdAt", "updatedAt") values (?, ?, ?, ?, ?, ?, ?)',
    ).bind(crypto.randomUUID(), agentId, "list_payables", "active", userId, timestamp, timestamp),
  ]);
  const discovery = await request("/.well-known/agent-configuration");
  const { default_location } = await discovery.json<{ default_location: string }>();
  const token = await new SignJWT({ capabilities: ["list_payables"] })
    .setProtectedHeader({ alg: "EdDSA", typ: "agent+jwt" })
    .setAudience(default_location).setSubject(agentId).setIssuer(hostId)
    .setIssuedAt().setExpirationTime("20s").setJti(crypto.randomUUID()).sign(key.privateKey);
  const run = () => worker.fetch(new Request(`${origin}/mcp`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json, text/event-stream", "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_payables" } }),
  }), env, platform.ctx as unknown as ExecutionContext);
  expect(await (await run()).json()).toMatchObject({ result: { structuredContent: { result: { entries: [] } } } });
  expect(await (await run()).json()).toMatchObject({ result: { isError: true } });
});

it("cria e confirma a primeira conta autorizada em um banco D1", async () => {
  const verificationLinks: string[] = [];
  const email = "nova-conta@example.test";
  const auth = createDindinAuth({
    database: env.DB, baseURL: origin, secret, disableSignUp: false, allowedEmails: [email],
    secondaryStorage: createAuthSecondaryStorage(env.DB),
    async sendEmail(_recipient, _subject, link) { verificationLinks.push(link); },
  });
  const callAuth = (path: string, body: object) => auth.handler(new Request(`${origin}/api/auth/${path}`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "X-Forwarded-For": "127.0.0.2" },
    body: JSON.stringify(body),
  }));
  const result = await callAuth("sign-up/email", { email, password, name: "Conta nova" });
  expect(result.status, await result.clone().text()).toBe(200);
  expect(verificationLinks).toHaveLength(1);
  const verified = await auth.handler(new Request(verificationLinks[0]!));
  expect(verified.status).toBe(302);
  expect(new URL(verified.headers.get("Location")!, origin).searchParams.has("error")).toBe(false);
  const loggedIn = await callAuth("sign-in/email", { email, password });
  expect(loggedIn.status, await loggedIn.clone().text()).toBe(200);
  expect(loggedIn.headers.getSetCookie()).not.toHaveLength(0);
}, 10_000);

it("usa um convite de passkey uma vez e autentica com a chave cadastrada", async () => {
  const email = "passkey@example.test";
  const passkeyEnv = { ...env, ALLOWED_EMAILS: email, BETTER_AUTH_PASSKEY_ONLY: "true" };
  const call = (path: string, cookie = "", body?: object) =>
    request(`/api/auth/${path}`, cookie, body, undefined, passkeyEnv);
  const invite = randomBytes(32).toString("base64url");
  const otherInvite = randomBytes(32).toString("base64url");
  const addInvite = (token: string, invitedEmail: string, expiresAt: number) =>
    env.DB.prepare("insert into passkey_invites (token_hash, email, expires_at) values (?, ?, ?)")
      .bind(createHash("sha256").update(token).digest("hex"), invitedEmail, expiresAt).run();
  const expires = Math.floor(Date.now() / 1000) + 600;
  await addInvite(invite, email, expires);
  await addInvite(otherInvite, "fora-da-lista@example.test", expires);

  expect(await (await call("config")).json()).toMatchObject({
    passkey: true, passkeyOnly: true, google: false, signUp: false,
  });
  expect((await call("passkey/generate-register-options?context=invite")).status).toBe(403);
  expect((await call("passkey-invite", "", { token: otherInvite })).status).toBe(403);
  await env.DB.prepare("update passkey_invites set expires_at = 0 where email = ?").bind(email).run();
  expect((await call("passkey-invite", "", { token: invite })).status).toBe(403);
  await env.DB.prepare("update passkey_invites set expires_at = ? where email = ?").bind(expires, email).run();
  const inviteResponse = await call("passkey-invite", "", { token: invite });
  expect(inviteResponse.status).toBe(204);
  const cookies = (response: Response) => response.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  const inviteCookie = cookies(inviteResponse);
  const options = await call("passkey/generate-register-options?context=invite", inviteCookie);
  expect(options.status, await options.clone().text()).toBe(200);
  const registrationChallenge = (await options.json() as { challenge: string }).challenge;

  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = publicKey.export({ format: "jwk" });
  const coseKey = encodeCBOR(new Map<number, number | Uint8Array>([
    [1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x!, "base64url")], [-3, Buffer.from(jwk.y!, "base64url")],
  ]));
  const credentialId = randomBytes(16);
  const asBase64 = (data: Uint8Array) => Buffer.from(data).toString("base64url");
  const rpIdHash = createHash("sha256").update("localhost").digest();
  const attestation = encodeCBOR(new Map<string, string | Uint8Array | Map<string, never>>([
    ["fmt", "none"],
    ["attStmt", new Map<string, never>()],
    ["authData", Buffer.concat([rpIdHash, Buffer.from([0x45, 0, 0, 0, 0]), Buffer.alloc(16), Buffer.from([0, 16]), credentialId, coseKey])],
  ]));
  const credential = { id: asBase64(credentialId), rawId: asBase64(credentialId), type: "public-key", clientExtensionResults: {} };
  const registered = await call("passkey/verify-registration", [inviteCookie, cookies(options)].join("; "), {
    createSession: true,
    response: {
      ...credential,
      response: {
        clientDataJSON: asBase64(Buffer.from(JSON.stringify({ type: "webauthn.create", challenge: registrationChallenge, origin }))),
        attestationObject: asBase64(attestation),
      },
    },
  });
  expect(registered.status, await registered.clone().text()).toBe(200);
  const registrationSession = await call("get-session", cookies(registered));
  expect(await registrationSession.json()).toMatchObject({ user: { email } });
  expect((await call("passkey-invite", "", { token: invite })).status).toBe(403);

  const authOptions = await call("passkey/generate-authenticate-options");
  expect(authOptions.status).toBe(200);
  const challenge = (await authOptions.json() as { challenge: string }).challenge;
  const clientData = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge, origin }));
  const authenticatorData = Buffer.concat([rpIdHash, Buffer.from([0x05, 0, 0, 0, 1])]);
  const signature = sign("sha256", Buffer.concat([authenticatorData, createHash("sha256").update(clientData).digest()]), privateKey);
  const authenticated = await call("passkey/verify-authentication", cookies(authOptions), {
    response: { ...credential, response: {
      clientDataJSON: asBase64(clientData),
      authenticatorData: asBase64(authenticatorData),
      signature: asBase64(signature),
    } },
  });
  expect(authenticated.status, await authenticated.clone().text()).toBe(200);
  expect(authenticated.headers.getSetCookie()).toEqual(expect.arrayContaining([
    expect.stringMatching(/session_token=.*Max-Age=2592000.*HttpOnly/i),
  ]));
  const sessionCookies = cookies(authenticated);
  expect(await (await call("get-session", sessionCookies)).json()).toMatchObject({ user: { email } });

  // A session created under the previous seven-day policy renews on reopening.
  const { session } = await authenticated.json<{ session: { token: string } }>();
  const previousExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await env.DB.batch([
    env.DB.prepare('update session set "expiresAt" = ? where token = ?').bind(previousExpiry, session.token),
    env.DB.prepare("delete from auth_cache where key = ?").bind(session.token),
  ]);
  const renewed = await call("get-session", sessionCookies);
  expect(renewed.status, await renewed.clone().text()).toBe(200);
  expect(renewed.headers.getSetCookie()).toEqual(expect.arrayContaining([
    expect.stringMatching(/session_token=.*Max-Age=2592000.*HttpOnly/i),
  ]));
  const persisted = await env.DB.prepare('select "expiresAt" from session where token = ?').bind(session.token).first<string>("expiresAt");
  expect(Date.parse(persisted!)).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);
  expect(await (await call("get-session", cookies(renewed))).json()).toMatchObject({ user: { email } });
  expect((await call("sign-in/email", "", { email, password })).ok).toBe(false);
  expect((await call("sign-out", sessionCookies, {})).status).toBe(200);
  expect(await (await call("get-session", sessionCookies)).json()).toBeNull();
}, 10_000);
