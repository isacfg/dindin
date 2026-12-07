import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import {
  SupabaseAuthAdapter,
  SupabaseStorageAdapter,
} from "./adapters/supabase.ts";
import { createApp, DEFAULT_CORS_ORIGINS } from "./app.ts";

export interface WorkerEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  CORS_ORIGINS?: string;
  ASSETS?: Fetcher;
}

const fallbackAuthAdapter = new InMemoryAuthAdapter();
const fallbackStorageAdapter = new InMemoryStorageAdapter();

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

function createWorkerApp(env: WorkerEnv) {
  const hasSupabase = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY);

  if (hasSupabase) {
    const config = {
      supabaseUrl: env.SUPABASE_URL!,
      supabaseAnonKey: env.SUPABASE_ANON_KEY!,
    };
    return createApp({
      authAdapter: new SupabaseAuthAdapter(config),
      storageAdapter: new SupabaseStorageAdapter(config),
      createStorageForToken: (accessToken) =>
        new SupabaseStorageAdapter(config, accessToken),
      corsOrigins: resolveCorsOrigins(env.CORS_ORIGINS),
    });
  }

  return createApp({
    authAdapter: fallbackAuthAdapter,
    storageAdapter: fallbackStorageAdapter,
    corsOrigins: resolveCorsOrigins(env.CORS_ORIGINS),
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
};
