import { D1StorageAdapter } from "./adapters/d1.ts";
import { HttpPluggyAdapter } from "./adapters/pluggy.ts";
import { handleDindinMcp } from "./auth/mcp.ts";
import { guardAgentRoute, handleAgentApprovalRequests } from "./auth/agents.ts";
import { clearExpiredAuthCache, createAuthSecondaryStorage } from "./auth/secondary-storage.ts";
import { createDindinAuth } from "./auth/better-auth.ts";
import { createPasskeyInvites } from "./auth/passkey-invites.ts";
import { createApp, DEFAULT_CORS_ORIGINS, type CreateAppOptions } from "./app.ts";
import { createExpenseClassifier } from "./services/expense-classifier.ts";
import { syncAllActivePluggyConnections } from "./services/pluggy-sync.ts";

export interface WorkerEnv {
  DB: D1Database;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_DISABLE_SIGNUP?: string;
  BETTER_AUTH_PASSKEY_ONLY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  GEMINI_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
  ALLOWED_EMAILS?: string;
  PLUGGY_ENCRYPTION_KEY?: string;
  PLUGGY_WEBHOOK_SECRET?: string;
  CORS_ORIGINS?: string;
  ASSETS?: Fetcher;
}

const pluggyAdapter = new HttpPluggyAdapter();

function parseList(value?: string) {
  return (value ?? "").split(",").map(item => item.trim()).filter(Boolean);
}

function createWorkerApp(env: WorkerEnv, authenticateRequest?: CreateAppOptions["authenticateRequest"]) {
  return createApp({
    authenticateRequest,
    classifyExpense: env.GEMINI_API_KEY ? createExpenseClassifier(env.GEMINI_API_KEY) : undefined,
    createStorageForUser: user => new D1StorageAdapter(env.DB, { userId: user.id }),
    adminStorageAdapter: new D1StorageAdapter(env.DB, { system: true }),
    pluggyAdapter,
    pluggyEncryptionKey: env.PLUGGY_ENCRYPTION_KEY,
    pluggyWebhookSecret: env.PLUGGY_WEBHOOK_SECRET,
    corsOrigins: [...DEFAULT_CORS_ORIGINS, ...parseList(env.CORS_ORIGINS)],
    allowedEmails: parseList(env.ALLOWED_EMAILS),
  });
}

async function handleApi(request: Request, env: WorkerEnv, ctx: ExecutionContext) {
  const url = new URL(request.url);
  const baseURL = env.BETTER_AUTH_URL;
  const secret = env.BETTER_AUTH_SECRET;
  const allowedEmails = parseList(env.ALLOWED_EMAILS);
  const configured = Boolean(baseURL && secret && allowedEmails.length);
  const disableSignUp = env.BETTER_AUTH_DISABLE_SIGNUP === "true";
  const passkeyOnly = env.BETTER_AUTH_PASSKEY_ONLY === "true";
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET }
    : undefined;
  const mail = env.RESEND_API_KEY && env.AUTH_EMAIL_FROM
    ? { key: env.RESEND_API_KEY, from: env.AUTH_EMAIL_FROM }
    : undefined;

  if (url.pathname === "/api/auth/config" && request.method === "GET") {
    return Response.json({
      passkey: configured,
      agentAuth: configured,
      mcp: configured,
      passkeyOnly,
      google: configured && !passkeyOnly && Boolean(google),
      passwordReset: configured && !passkeyOnly && Boolean(mail),
      signUp: configured && !passkeyOnly && !disableSignUp && Boolean(mail),
    });
  }

  const discovery = url.pathname === "/.well-known/agent-configuration";
  const mcp = url.pathname === "/mcp";
  const authRoute = discovery || mcp || url.pathname.startsWith("/api/auth/");
  if (!configured || !baseURL || !secret) {
    return authRoute
      ? Response.json({ message: "Autenticação ainda não configurada neste ambiente." }, { status: 503 })
      : createWorkerApp(env).fetch(request, env, ctx);
  }

  const origin = new URL(baseURL).origin;
  const requestOrigin = request.headers.get("Origin");
  const usesSessionCookie = request.headers.has("Cookie");
  if ((authRoute || usesSessionCookie) && (
    url.origin !== origin || (requestOrigin && requestOrigin !== origin) ||
    (request.headers.get("Sec-Fetch-Site") === "cross-site" && !["GET", "HEAD"].includes(request.method))
  )) {
    return Response.json({ message: "Origem não autorizada." }, { status: 403 });
  }

  if (!authRoute && !usesSessionCookie) return createWorkerApp(env).fetch(request, env, ctx);

  const passkeyInvites = passkeyOnly ? createPasskeyInvites(env.DB, allowedEmails, origin) : undefined;
  if (url.pathname === "/api/auth/passkey-invite") {
    return passkeyInvites ? passkeyInvites.start(request) : new Response(null, { status: 404 });
  }

  const auth = createDindinAuth({
    database: env.DB,
    baseURL: origin,
    secret,
    disableSignUp,
    passkeyInvites,
    secondaryStorage: createAuthSecondaryStorage(env.DB),
    async agentApi(user, path, body, method) {
      const app = createWorkerApp(env, async () => user);
      return app.request(path, {
        method: method ?? (body ? "POST" : "GET"),
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
    },
    allowedEmails,
    google,
    sendEmail: mail ? async (to, subject, link) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${mail.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: mail.from, to: [to], subject, text: link }),
      });
      if (!response.ok) throw new Error(`Não foi possível enviar o e-mail de autenticação (${response.status}).`);
    } : undefined,
    ipAddressHeaders: ["cf-connecting-ip"],
    runInBackground: promise => ctx.waitUntil(promise),
  });

  if (mcp) return handleDindinMcp(request, origin, incoming => auth.handler(incoming));
  if (discovery && request.method === "GET") return Response.json(await auth.api.getAgentConfiguration());
  if (authRoute) {
    const approval = await handleAgentApprovalRequests(request, env.DB, async () => {
      const session = await auth.api.getSession({ headers: request.headers, query: { disableRefresh: true } });
      return session?.user.id;
    });
    return approval ?? await guardAgentRoute(request) ?? await auth.handler(request);
  }
  const app = createWorkerApp(env, async (incoming) => {
    const session = await auth.api.getSession({ headers: incoming.headers, query: { disableRefresh: true } });
    return session ? { id: session.user.id, email: session.user.email, displayName: session.user.name } : null;
  });
  return app.fetch(request, env, ctx);
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api/") || pathname === "/api" || pathname === "/.well-known/agent-configuration" || pathname === "/mcp") {
      return handleApi(request, env, ctx);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not Found", { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(clearExpiredAuthCache(env.DB));
    const encryptionKey = env.PLUGGY_ENCRYPTION_KEY?.trim();
    if (!encryptionKey) return;

    await syncAllActivePluggyConnections({
      storage: new D1StorageAdapter(env.DB, { system: true }),
      pluggyAdapter,
      encryptionKey,
    });
  },
};
