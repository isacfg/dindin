import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HealthResponse } from "../shared/index.ts";
import type { AuthAdapter, StorageAdapter } from "./adapters/types.ts";

export const DEFAULT_CORS_ORIGINS = [
  "https://localhost",
  "capacitor://localhost",
  "http://localhost",
] as const;

export interface CreateAppOptions {
  authAdapter: AuthAdapter;
  storageAdapter?: StorageAdapter;
  createStorageForToken?: (accessToken: string) => StorageAdapter;
  corsOrigins?: readonly string[];
  now?: () => Date;
}

export interface AppBindings {
  Variables: {
    authAdapter: AuthAdapter;
    getStorage: (accessToken?: string) => StorageAdapter;
  };
}

export function createApp(options: CreateAppOptions): Hono<AppBindings> {
  const allowedOrigins = new Set(options.corsOrigins ?? DEFAULT_CORS_ORIGINS);
  const now = options.now ?? (() => new Date());

  const app = new Hono<AppBindings>();

  app.use(
    "/api/*",
    cors({
      origin: (origin) => (origin && allowedOrigins.has(origin) ? origin : ""),
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Authorization", "Content-Type"],
      maxAge: 86400,
    }),
  );

  app.use("/api/*", async (c, next) => {
    c.set("authAdapter", options.authAdapter);
    c.set("getStorage", (accessToken?: string) => {
      if (options.createStorageForToken && accessToken) {
        return options.createStorageForToken(accessToken);
      }
      if (options.storageAdapter) {
        return options.storageAdapter;
      }
      throw new Error("StorageAdapter não configurado para esta requisição.");
    });
    await next();
  });

  app.get("/api/health", (c) => {
    const payload: HealthResponse = {
      status: "ok",
      service: "dindin-api",
      timestamp: now().toISOString(),
    };
    return c.json(payload, 200);
  });

  app.all("/api/*", (c) =>
    c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "Rota não encontrada.",
        },
      },
      404,
    ),
  );

  return app;
}
