import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { HttpPluggyAdapter } from "./adapters/pluggy.ts";
import {
  SupabaseAuthAdapter,
  SupabaseStorageAdapter,
} from "./adapters/supabase.ts";
import type { StorageAdapter } from "./adapters/types.ts";
import { createApp, DEFAULT_CORS_ORIGINS } from "./app.ts";
import { syncAllActivePluggyConnections } from "./services/pluggy-sync.ts";

export interface WorkerEnv {
  SUPABASE_URL?: string;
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

function createWorkerApp(env: WorkerEnv) {
  const hasSupabase = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);
  const allowedEmails = resolveAllowedEmails(env.ALLOWED_EMAILS);

  if (hasSupabase) {
    const config = {
      supabaseUrl: env.SUPABASE_URL!,
      supabaseAnonKey: env.SUPABASE_ANON_KEY!,
    };
    return createApp({
      authAdapter: new SupabaseAuthAdapter(config),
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

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/api") {
      const app = createWorkerApp(env);
      return app.fetch(request, env, ctx);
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
