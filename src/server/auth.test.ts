import { describe, expect, it } from "vitest";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

describe("Seam 1 · Autenticação Bearer, Onboarding Idempotente e Isolamento", () => {
  it("rejeita com 401 requisições sem token ou com Bearer token inválido em GET /api/me e POST /api/onboarding", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const app = createApp({ authAdapter, storageAdapter });

    const missingMe = await app.request("/api/me");
    expect(missingMe.status).toBe(401);
    expect(await missingMe.json()).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou expirada.",
      },
    });

    const malformedMe = await app.request("/api/me", {
      headers: { Authorization: "Basic abc123" },
    });
    expect(malformedMe.status).toBe(401);

    const invalidOnboarding = await app.request("/api/onboarding", {
      method: "POST",
      headers: { Authorization: "Bearer token-inexistente" },
    });
    expect(invalidOnboarding.status).toBe(401);
    expect(await invalidOnboarding.json()).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou expirada.",
      },
    });
  });

  it("cria perfil e exatamente as 5 categorias padrão de forma idempotente em POST /api/onboarding e retorna em GET /api/me", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana Silva",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const first = await app.request("/api/onboarding", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ displayName: "Ana Clara" }),
    });

    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as {
      user: { id: string; email: string; displayName?: string };
      profile: {
        userId: string;
        displayName: string;
        theme: string;
        mascotFlavor: string;
      };
      categories: Array<{
        id: string;
        userId: string;
        name: string;
        flavor: string;
        icon: string;
        isDefault: boolean;
        sortOrder: number;
      }>;
    };

    expect(firstBody.user).toEqual({
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana Silva",
    });
    expect(firstBody.profile).toMatchObject({
      userId: "user-ana",
      displayName: "Ana Clara",
      theme: "light",
      mascotFlavor: "limao",
    });
    expect(
      firstBody.categories.map((c) => ({
        userId: c.userId,
        name: c.name,
        flavor: c.flavor,
        icon: c.icon,
        isDefault: c.isDefault,
        sortOrder: c.sortOrder,
      })),
    ).toEqual([
      { userId: "user-ana", name: "Moradia", flavor: "goiaba", icon: "home", isDefault: true, sortOrder: 0 },
      { userId: "user-ana", name: "Mercado", flavor: "maracuja", icon: "shopping-cart", isDefault: true, sortOrder: 1 },
      { userId: "user-ana", name: "Transporte", flavor: "ceu", icon: "car", isDefault: true, sortOrder: 2 },
      { userId: "user-ana", name: "Lazer", flavor: "acai", icon: "sparkles", isDefault: true, sortOrder: 3 },
      { userId: "user-ana", name: "Assinaturas", flavor: "cupuacu", icon: "repeat", isDefault: true, sortOrder: 4 },
    ]);

    // Repetir onboarding NÃO duplica categorias nem sobrescreve tema/sabor já existentes
    await storageAdapter.upsertProfile({
      ...firstBody.profile,
      theme: "dark",
      mascotFlavor: "acai",
      createdAt: "2026-12-06T12:00:00.000Z",
      updatedAt: "2026-12-06T12:05:00.000Z",
    });

    const second = await app.request("/api/onboarding", {
      method: "POST",
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(second.status).toBe(200);
    const secondBody = (await second.json()) as typeof firstBody;
    expect(secondBody.categories).toHaveLength(5);
    expect(secondBody.categories.map((c) => c.id)).toEqual(
      firstBody.categories.map((c) => c.id),
    );
    expect(secondBody.profile.theme).toBe("dark");
    expect(secondBody.profile.mascotFlavor).toBe("acai");
    expect(secondBody.profile.displayName).toBe("Ana Clara");

    // GET /api/me retorna os mesmos dados persistidos
    const me = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(me.status).toBe(200);
    expect(await me.json()).toEqual(secondBody);
  });

  it("isola estritamente perfil e categorias entre Usuário A e Usuário B e repassa o usuário autenticado para createStorageForUser", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    const usersPassedToStorage: string[] = [];

    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });
    authAdapter.registerToken("token-bruno", {
      id: "user-bruno",
      email: "bruno@dindin.app",
      displayName: "Bruno",
    });

    const app = createApp({
      authAdapter,
      createStorageForUser: (user) => {
        usersPassedToStorage.push(user.id);
        return storageAdapter;
      },
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const resAna = await app.request("/api/onboarding", {
      method: "POST",
      headers: { Authorization: "Bearer token-ana" },
    });
    const resBruno = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-bruno" },
    });

    expect(resAna.status).toBe(200);
    expect(resBruno.status).toBe(200);
    expect(usersPassedToStorage).toEqual(["user-ana", "user-bruno"]);

    const bodyAna = (await resAna.json()) as {
      profile: { userId: string; displayName: string };
      categories: Array<{ id: string; userId: string }>;
    };
    const bodyBruno = (await resBruno.json()) as {
      profile: { userId: string; displayName: string };
      categories: Array<{ id: string; userId: string }>;
    };

    expect(bodyAna.profile.userId).toBe("user-ana");
    expect(bodyAna.profile.displayName).toBe("Ana");
    expect(bodyBruno.profile.userId).toBe("user-bruno");
    expect(bodyBruno.profile.displayName).toBe("Bruno");

    expect(bodyAna.categories).toHaveLength(5);
    expect(bodyBruno.categories).toHaveLength(5);
    expect(bodyAna.categories.every((c) => c.userId === "user-ana")).toBe(true);
    expect(bodyBruno.categories.every((c) => c.userId === "user-bruno")).toBe(true);

    const anaIds = new Set(bodyAna.categories.map((c) => c.id));
    expect(bodyBruno.categories.some((c) => anaIds.has(c.id))).toBe(false);

    const badJson = await app.request("/api/onboarding", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: "{json-quebrado",
    });
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
  });
});
