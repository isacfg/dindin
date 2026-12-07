import { describe, expect, it } from "vitest";
import type { Entry, MonthSummaryResponse } from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

function setupTestApp() {
  const authAdapter = new InMemoryAuthAdapter();
  const storageAdapter = new InMemoryStorageAdapter();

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
    storageAdapter,
    now: () => new Date("2026-12-18T12:00:00.000Z"),
  });

  return { app, storageAdapter };
}

describe("Seam 1 · Lançamento Rápido (POST /api/entries)", () => {
  it("rejeita com 401 sem autenticação", async () => {
    const { app } = setupTestApp();

    const res = await app.request("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "income",
        amountCents: 10000,
        occurredOn: "2026-12-18",
      }),
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou expirada.",
      },
    });
  });

  it("cria gasto com descrição explícita e sem descrição (usa nome da categoria) e atualiza ranking e Tubo de Sobra", async () => {
    const { app } = setupTestApp();

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const me = (await meRes.json()) as {
      categories: Array<{ id: string; name: string; flavor: string }>;
    };
    const mercado = me.categories.find((c) => c.flavor === "maracuja")!;
    const lazer = me.categories.find((c) => c.flavor === "acai")!;

    // Primeiro registra uma entrada para o Tubo de Sobra mostrar segmento Limão
    const incomeRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 500000,
        occurredOn: "2026-12-05",
        description: "Salário",
      }),
    });
    expect(incomeRes.status).toBe(201);

    const explicitRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 4850,
        occurredOn: "2026-12-18",
        categoryId: mercado.id,
        description: "Feira da semana",
      }),
    });
    expect(explicitRes.status).toBe(201);
    const explicitBody = (await explicitRes.json()) as { entry: Entry };
    expect(explicitBody.entry).toMatchObject({
      userId: "user-ana",
      kind: "expense",
      amountCents: 4850,
      occurredOn: "2026-12-18",
      competencia: "2026-12",
      description: "Feira da semana",
      categoryId: mercado.id,
      cardId: null,
    });

    const autoDescRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 12000,
        occurredOn: "2026-12-18",
        categoryId: lazer.id,
        description: "   ",
      }),
    });
    expect(autoDescRes.status).toBe(201);
    const autoDescBody = (await autoDescRes.json()) as { entry: Entry };
    expect(autoDescBody.entry.description).toBe("Lazer");

    const summaryRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(summaryRes.status).toBe(200);
    const summary = (await summaryRes.json()) as MonthSummaryResponse;
    expect(summary.incomeCents).toBe(500000);
    expect(summary.expenseCents).toBe(16850);
    expect(summary.sobraCents).toBe(483150);
    expect(summary.expenseCount).toBe(2);
    expect(summary.incomeCount).toBe(1);
    expect(summary.categoryBreakdown.map((item) => item.category.id)).toEqual([
      lazer.id,
      mercado.id,
    ]);
    expect(summary.tubeSegments.map((seg) => seg.flavor)).toEqual([
      "acai",
      "maracuja",
      "limao",
    ]);
  });

  it("cria ganho com descrição explícita e sem descrição (usa 'Renda'), confirmando categoryId null", async () => {
    const { app } = setupTestApp();

    const explicitRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 75000,
        occurredOn: "2026-12-10",
        description: "Freela design",
      }),
    });
    expect(explicitRes.status).toBe(201);
    const explicitBody = (await explicitRes.json()) as { entry: Entry };
    expect(explicitBody.entry).toMatchObject({
      kind: "income",
      amountCents: 75000,
      description: "Freela design",
      categoryId: null,
      cardId: null,
      competencia: "2026-12",
    });

    const autoRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 25000,
        occurredOn: "2026-12-12",
      }),
    });
    expect(autoRes.status).toBe(201);
    const autoBody = (await autoRes.json()) as { entry: Entry };
    expect(autoBody.entry).toMatchObject({
      kind: "income",
      amountCents: 25000,
      description: "Renda",
      categoryId: null,
      cardId: null,
    });

    const summaryRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const summary = (await summaryRes.json()) as MonthSummaryResponse;
    expect(summary.incomeCents).toBe(100000);
    expect(summary.incomeCount).toBe(2);
    expect(summary.sobraCents).toBe(100000);
  });

  it("valida 400 para valores inválidos, datas inexistentes, categoria ausente/alheia e ganho com categoria ou cartão", async () => {
    const { app, storageAdapter } = setupTestApp();

    const anaMeRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const anaMe = (await anaMeRes.json()) as {
      categories: Array<{ id: string }>;
    };
    const anaCatId = anaMe.categories[0]!.id;

    const brunoMeRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-bruno" },
    });
    const brunoMe = (await brunoMeRes.json()) as {
      categories: Array<{ id: string }>;
    };
    const brunoCatId = brunoMe.categories[0]!.id;

    storageAdapter.seedCards([
      {
        id: "card-bruno",
        userId: "user-bruno",
        name: "Inter",
        color: "maracuja",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ]);

    const invalidPayloads: Array<{
      label: string;
      body: Record<string, unknown>;
      expectedCode: string;
    }> = [
      {
        label: "valor zero",
        body: {
          kind: "income",
          amountCents: 0,
          occurredOn: "2026-12-18",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "valor negativo",
        body: {
          kind: "income",
          amountCents: -500,
          occurredOn: "2026-12-18",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "valor float",
        body: {
          kind: "income",
          amountCents: 48.5,
          occurredOn: "2026-12-18",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "data inexistente no calendário (2026-02-31)",
        body: {
          kind: "income",
          amountCents: 1000,
          occurredOn: "2026-02-31",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "data bissexta inválida (2026-02-29)",
        body: {
          kind: "income",
          amountCents: 1000,
          occurredOn: "2026-02-29",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "gasto sem categoria",
        body: {
          kind: "expense",
          amountCents: 1500,
          occurredOn: "2026-12-18",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "ganho com categoria preenchida",
        body: {
          kind: "income",
          amountCents: 1500,
          occurredOn: "2026-12-18",
          categoryId: anaCatId,
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "ganho com cartão preenchido",
        body: {
          kind: "income",
          amountCents: 1500,
          occurredOn: "2026-12-18",
          cardId: "card-bruno",
        },
        expectedCode: "VALIDATION_ERROR",
      },
      {
        label: "gasto com categoria inexistente",
        body: {
          kind: "expense",
          amountCents: 1500,
          occurredOn: "2026-12-18",
          categoryId: "cat-inexistente",
        },
        expectedCode: "INVALID_CATEGORY",
      },
      {
        label: "gasto com categoria de outro usuário",
        body: {
          kind: "expense",
          amountCents: 1500,
          occurredOn: "2026-12-18",
          categoryId: brunoCatId,
        },
        expectedCode: "INVALID_CATEGORY",
      },
      {
        label: "gasto com cartão de outro usuário",
        body: {
          kind: "expense",
          amountCents: 1500,
          occurredOn: "2026-12-18",
          categoryId: anaCatId,
          cardId: "card-bruno",
        },
        expectedCode: "INVALID_CARD",
      },
    ];

    for (const testCase of invalidPayloads) {
      const res = await app.request("/api/entries", {
        method: "POST",
        headers: {
          Authorization: "Bearer token-ana",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(testCase.body),
      });

      expect(res.status, testCase.label).toBe(400);
      expect(await res.json(), testCase.label).toMatchObject({
        error: { code: testCase.expectedCode },
      });
    }
  });
});
