import { describe, expect, it } from "vitest";
import { MASCOT_FLAVOR_IDS } from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

describe("Seam 1 · Perfil, Tema e 10 Sabores do Dindin Bot (UC-10)", () => {
  it("retorna 401 sem token e 200 com o perfil autenticado em GET /api/profile", async () => {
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

    const unauth = await app.request("/api/profile");
    expect(unauth.status).toBe(401);
    expect(await unauth.json()).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou expirada.",
      },
    });

    const res = await app.request("/api/profile", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      profile: {
        userId: "user-ana",
        displayName: "Ana Silva",
        theme: "light",
        mascotFlavor: "limao",
        createdAt: "2026-12-06T12:00:00.000Z",
        updatedAt: "2026-12-06T12:00:00.000Z",
      },
    });
  });

  it("atualiza tema e qualquer um dos 10 sabores oficiais em PATCH /api/profile, reflete em GET /api/me e preserva dados financeiros", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana Silva",
    });

    let currentNow = new Date("2026-12-06T12:00:00.000Z");
    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => currentNow,
    });

    // Garante onboarding inicial e registra lançamento financeiro
    const initialMe = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(initialMe.status).toBe(200);

    storageAdapter.seedEntries([
      {
        id: "entry-sal-1",
        userId: "user-ana",
        kind: "income",
        amountCents: 520000,
        occurredOn: "2026-12-05",
        competencia: "2026-12",
        description: "Salário",
        categoryId: null,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: "2026-12-05T10:00:00.000Z",
        updatedAt: "2026-12-05T10:00:00.000Z",
      },
    ]);

    currentNow = new Date("2026-12-06T13:15:00.000Z");
    const patchTheme = await app.request("/api/profile", {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ theme: "dark" }),
    });

    expect(patchTheme.status).toBe(200);
    expect(await patchTheme.json()).toEqual({
      profile: {
        userId: "user-ana",
        displayName: "Ana Silva",
        theme: "dark",
        mascotFlavor: "limao",
        createdAt: "2026-12-06T12:00:00.000Z",
        updatedAt: "2026-12-06T13:15:00.000Z",
      },
    });

    // Todos os 10 sabores oficiais são aceitos preservando theme=dark e displayName
    for (const flavor of MASCOT_FLAVOR_IDS) {
      currentNow = new Date("2026-12-06T14:00:00.000Z");
      const patchFlavor = await app.request("/api/profile", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer token-ana",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mascotFlavor: flavor }),
      });
      expect(patchFlavor.status).toBe(200);
      const body = (await patchFlavor.json()) as {
        profile: { theme: string; mascotFlavor: string; displayName: string };
      };
      expect(body.profile).toMatchObject({
        displayName: "Ana Silva",
        theme: "dark",
        mascotFlavor: flavor,
      });
    }

    // Seleciona pedacinho_do_ceu + light para confirmar em GET /api/me
    const finalPatch = await app.request("/api/profile", {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        theme: "light",
        mascotFlavor: "pedacinho_do_ceu",
      }),
    });
    expect(finalPatch.status).toBe(200);

    const meAfter = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(meAfter.status).toBe(200);
    const meJson = (await meAfter.json()) as {
      profile: { theme: string; mascotFlavor: string; displayName: string };
      categories: unknown[];
    };
    expect(meJson.profile).toMatchObject({
      displayName: "Ana Silva",
      theme: "light",
      mascotFlavor: "pedacinho_do_ceu",
    });
    expect(meJson.categories).toHaveLength(5);

    // Dados financeiros intactos
    const monthRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(monthRes.status).toBe(200);
    const monthJson = (await monthRes.json()) as {
      incomeCents: number;
      sobraCents: number;
    };
    expect(monthJson.incomeCents).toBe(520000);
    expect(monthJson.sobraCents).toBe(520000);
  });

  it("rejeita com 400 VALIDATION_ERROR tema inválido, sabor fora dos 10 oficiais, corpo vazio ou JSON inválido", async () => {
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

    const invalidPayloads: Array<{ label: string; body: string }> = [
      { label: "tema sepia", body: JSON.stringify({ theme: "sepia" }) },
      { label: "sabor goiaba", body: JSON.stringify({ mascotFlavor: "goiaba" }) },
      { label: "sabor azul", body: JSON.stringify({ mascotFlavor: "azul" }) },
      { label: "corpo vazio", body: JSON.stringify({}) },
      { label: "displayName vazio", body: JSON.stringify({ displayName: "   " }) },
      { label: "json quebrado", body: "{nao-eh-json" },
    ];

    for (const testCase of invalidPayloads) {
      const res = await app.request("/api/profile", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer token-ana",
          "Content-Type": "application/json",
        },
        body: testCase.body,
      });

      expect(res.status, testCase.label).toBe(400);
      expect(await res.json(), testCase.label).toMatchObject({
        error: { code: "VALIDATION_ERROR" },
      });
    }

    const unauthPatch = await app.request("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: "dark" }),
    });
    expect(unauthPatch.status).toBe(401);
  });
});
