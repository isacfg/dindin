import { describe, expect, it } from "vitest";
import { InMemoryAuthAdapter, InMemoryStorageAdapter } from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

describe("Seam 1 · API Hono (/api/health e adapters)", () => {
  it("responde 200 OK em GET /api/health com contrato esperado", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const response = await app.request("/api/health");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      service: "dindin-api",
      timestamp: "2026-12-06T12:00:00.000Z",
    });
  });

  it("libera CORS explicitamente para origens Capacitor configuradas e recusa origens desconhecidas", async () => {
    const app = createApp({
      authAdapter: new InMemoryAuthAdapter(),
      storageAdapter: new InMemoryStorageAdapter(),
    });

    const capacitorResponse = await app.request("/api/health", {
      headers: { Origin: "capacitor://localhost" },
    });
    expect(capacitorResponse.status).toBe(200);
    expect(capacitorResponse.headers.get("access-control-allow-origin")).toBe(
      "capacitor://localhost",
    );

    const untrustedResponse = await app.request("/api/health", {
      headers: { Origin: "https://evil.example" },
    });
    expect(untrustedResponse.status).toBe(200);
    expect(
      untrustedResponse.headers.get("access-control-allow-origin"),
    ).toBeNull();
  });

  it("retorna 404 estruturado em JSON para rotas inexistentes sob /api/*", async () => {
    const app = createApp({
      authAdapter: new InMemoryAuthAdapter(),
      storageAdapter: new InMemoryStorageAdapter(),
    });

    const response = await app.request("/api/nao-existe");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Rota não encontrada.",
      },
    });
  });

  it("aceita adapters injetados de Auth e Persistência com isolamento por usuário", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });

    expect(await authAdapter.verifyToken("token-ana")).toEqual({
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });
    expect(await authAdapter.verifyToken("token-invalido")).toBeNull();

    const storageAdapter = new InMemoryStorageAdapter();
    const savedProfile = await storageAdapter.upsertProfile({
      userId: "user-ana",
      displayName: "Ana",
      theme: "dark",
      mascotFlavor: "acai",
      createdAt: "2026-12-06T12:00:00.000Z",
      updatedAt: "2026-12-06T12:00:00.000Z",
    });

    expect(savedProfile.theme).toBe("dark");
    expect(await storageAdapter.getProfile("user-ana")).toEqual(savedProfile);
    expect(await storageAdapter.getProfile("user-bruno")).toBeNull();
    expect(await storageAdapter.listCategories("user-ana")).toEqual([]);
    expect(await storageAdapter.listCards("user-ana")).toEqual([]);
    expect(
      await storageAdapter.listEntriesByCompetencia("user-ana", "2026-12"),
    ).toEqual([]);
    expect(await storageAdapter.listRecurrences("user-ana")).toEqual([]);
    expect(
      await storageAdapter.listRecurrenceExceptions("user-ana", "2026-12"),
    ).toEqual([]);
  });
});
