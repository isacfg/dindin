import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { HttpPluggyAdapter } from "./adapters/pluggy.ts";
import { PostgresDialect } from "kysely";
import { Pool } from "pg";
import { SupabaseStorageAdapter } from "./adapters/supabase.ts";
import { handleDindinMcp } from "./auth/mcp.ts";
import { guardAgentRoute } from "./auth/agents.ts";
import { createAuthSecondaryStorage } from "./auth/secondary-storage.ts";
import { createDindinAuth } from "./auth/better-auth.ts";
import { createSupabaseTokenSigner } from "./auth/supabase-token.ts";
import type { StorageAdapter } from "./adapters/types.ts";
import { createApp, DEFAULT_CORS_ORIGINS } from "./app.ts";
import { createExpenseClassifier } from "./services/expense-classifier.ts";
import { syncAllActivePluggyConnections } from "./services/pluggy-sync.ts";

export interface WorkerEnv {
  SUPABASE_URL?: string;
  SUPABASE_RLS_JWK?: string;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_DATABASE_URL?: string;
  AUTH_DB?: Hyperdrive;
  BETTER_AUTH_DISABLE_SIGNUP?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  GEMINI_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ALLOWED_EMAILS?: string;
  PLUGGY_ENCRYPTION_KEY?: string;
  PLUGGY_WEBHOOK_SECRET?: string;
  CORS_ORIGINS?: string;
  ASSETS?: Fetcher;
}

const fallbackAuthAdapter = new InMemoryAuthAdapter();
const fallbackStorageAdapter = new InMemoryStorageAdapter();
const sharedPluggyAdapter = new HttpPluggyAdapter();

function resolveCorsOrigins(raw?: string): readonly string[] {
  if (!raw) {
    return DEFAULT_CORS_ORIGINS;
  }
  const extra = raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_CORS_ORIGINS, ...extra]));
}

function resolveAllowedEmails(raw?: string): readonly string[] | undefined {
  if (!raw) {
    return undefined;
  }
  const parsed = raw
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : undefined;
}

function createAdminStorage(env: WorkerEnv): StorageAdapter | undefined {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return new SupabaseStorageAdapter({
      supabaseUrl: env.SUPABASE_URL,
      supabaseAnonKey: env.SUPABASE_ANON_KEY ?? "",
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    });
  }
  return undefined;
}

function createWorkerApp(env: WorkerEnv, authenticateRequest?: Parameters<typeof createApp>[0]["authenticateRequest"]) {
  const hasSupabase = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
  const allowedEmails = resolveAllowedEmails(env.ALLOWED_EMAILS);

  if (hasSupabase) {
    const config = {
      supabaseUrl: env.SUPABASE_URL!,
      supabaseAnonKey: env.SUPABASE_ANON_KEY!,
    };
    return createApp({
      authenticateRequest,
      classifyExpense: env.GEMINI_API_KEY ? createExpenseClassifier(env.GEMINI_API_KEY) : undefined,
      storageAdapter: new SupabaseStorageAdapter(config),
      adminStorageAdapter: createAdminStorage(env),
      createStorageForToken: (accessToken) =>
        new SupabaseStorageAdapter(config, accessToken),
      pluggyAdapter: sharedPluggyAdapter,
      pluggyEncryptionKey: env.PLUGGY_ENCRYPTION_KEY,
      pluggyWebhookSecret: env.PLUGGY_WEBHOOK_SECRET,
      corsOrigins: resolveCorsOrigins(env.CORS_ORIGINS),
      allowedEmails,
    });
  }

  return createApp({
    authAdapter: fallbackAuthAdapter,
    storageAdapter: fallbackStorageAdapter,
    adminStorageAdapter: fallbackStorageAdapter,
    pluggyAdapter: sharedPluggyAdapter,
    pluggyEncryptionKey: env.PLUGGY_ENCRYPTION_KEY,
    pluggyWebhookSecret: env.PLUGGY_WEBHOOK_SECRET,
    corsOrigins: resolveCorsOrigins(env.CORS_ORIGINS),
    allowedEmails,
  });
}

async function handleApi(request: Request, env: WorkerEnv, ctx: ExecutionContext) {
  const url = new URL(request.url);
  const baseURL = env.BETTER_AUTH_URL;
  const secret = env.BETTER_AUTH_SECRET;
  const connectionString = env.AUTH_DB?.connectionString ?? env.BETTER_AUTH_DATABASE_URL;
  const configured = Boolean(baseURL && secret && connectionString && env.SUPABASE_URL && env.SUPABASE_ANON_KEY && env.SUPABASE_RLS_JWK);
  const disableSignUp = env.BETTER_AUTH_DISABLE_SIGNUP === "true";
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
      google: configured && Boolean(google),
      passwordReset: configured && Boolean(mail),
      signUp: configured && !disableSignUp && Boolean(mail),
    });
  }

  const discovery = url.pathname === "/.well-known/agent-configuration";
  const mcp = url.pathname === "/mcp";
  const authRoute = discovery || mcp || url.pathname.startsWith("/api/auth/");
  if (!configured || !baseURL || !secret || !connectionString || !env.SUPABASE_URL || !env.SUPABASE_RLS_JWK) {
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

  const pool = new Pool({ connectionString, max: 2, connectionTimeoutMillis: 5000 });
  try {
    const sign = createSupabaseTokenSigner(env.SUPABASE_URL, env.SUPABASE_RLS_JWK);
    const auth = createDindinAuth({
      database: { dialect: new PostgresDialect({ pool }), type: "postgres", schemaName: "dindin_auth", transaction: true },
      baseURL: origin,
      secret,
      disableSignUp,
      secondaryStorage: createAuthSecondaryStorage(pool),
      async agentApi(user, path, body, method) {
        const accessToken = await sign(user.id);
        const app = createWorkerApp(env, async () => ({ user, accessToken }));
        return app.request(path, {
          method: method ?? (body ? "POST" : "GET"),
          ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
        });
      },
      allowedEmails: resolveAllowedEmails(env.ALLOWED_EMAILS),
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

    if (mcp) return await handleDindinMcp(request, origin, incoming => auth.handler(incoming));
    if (discovery && request.method === "GET") return Response.json(await auth.api.getAgentConfiguration());
    if (authRoute) return await guardAgentRoute(request) ?? await auth.handler(request);
    const app = createWorkerApp(env, async (incoming) => {
      if (!incoming.headers.has("Cookie")) return null;
      const session = await auth.api.getSession({ headers: incoming.headers, query: { disableRefresh: true } });
      if (!session) return null;
      return {
        user: { id: session.user.id, email: session.user.email, displayName: session.user.name },
        accessToken: await sign(session.user.id),
      };
    });
    return await app.fetch(request, env, ctx);
  } finally {
    await pool.end();
  }
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/api" || url.pathname === "/.well-known/agent-configuration" || url.pathname === "/mcp") {
      return handleApi(request, env, ctx);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },

  async scheduled(
    _controller: ScheduledController,
    env: WorkerEnv,
    _ctx: ExecutionContext,
  ): Promise<void> {
    const encryptionKey = env.PLUGGY_ENCRYPTION_KEY?.trim();
    if (!encryptionKey) {
      return;
    }

    let storage: StorageAdapter;
    if (env.SUPABASE_URL) {
      const adminStorage = createAdminStorage(env);
      if (!adminStorage) {
        console.error(
          "[dindin cron] SUPABASE_SERVICE_ROLE_KEY não configurada; sincronização Pluggy abortada.",
        );
        return;
      }
      storage = adminStorage;
    } else {
      storage = fallbackStorageAdapter;
    }

    await syncAllActivePluggyConnections({
      storage,
      pluggyAdapter: sharedPluggyAdapter,
      encryptionKey,
    });
  },
};
