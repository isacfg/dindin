import { describe, expect, it } from "vitest";
import {
  formatCompetenciaShort,
  getCurrentCompetencia,
  shiftCompetencia,
  type MonthSummaryResponse,
} from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

describe("Seam 1 · Resumo Mensal por Competência (GET /api/months/:month)", () => {
  it("rejeita com 401 sem autenticação e com 400 INVALID_COMPETENCIA quando mês é inválido", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const unauth = await app.request("/api/months/2026-12");
    expect(unauth.status).toBe(401);
    expect(await unauth.json()).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "Sessão inválida ou expirada.",
      },
    });

    for (const invalidMonth of ["2026-13", "2026-00", "12-2026", "dezembro"]) {
      const res = await app.request(`/api/months/${invalidMonth}`, {
        headers: { Authorization: "Bearer token-ana" },
      });
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({
        error: {
          code: "INVALID_COMPETENCIA",
        },
      });
    }
  });

  it("executa onboarding automático e retorna estado no_income quando competência não tem lançamentos", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const res = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(res.status).toBe(200);

    const body = (await res.json()) as MonthSummaryResponse;
    expect(body).toMatchObject({
      competencia: "2026-12",
      incomeCents: 0,
      expenseCents: 0,
      sobraCents: 0,
      incomeCount: 0,
      expenseCount: 0,
      status: "no_income",
      committedPercent: 0,
      freePercent: 0,
      exceededPercent: 0,
      tubeSegments: [],
      categoryBreakdown: [],
      closing: {
        dailyAverageCents: 0,
        committedPercent: 0,
        projectedSobraCents: 0,
      },
      invoices: [],
      entries: [],
      cards: [],
    });
    expect(body.categories).toHaveLength(5);
    expect(body.categories.map((c: { name: string }) => c.name)).toEqual([
      "Moradia",
      "Mercado",
      "Transporte",
      "Lazer",
      "Assinaturas",
    ]);
  });

  it("calcula exemplo trabalhado positivo (R$ 5.200 entrada, R$ 3.360 gasto, R$ 1.840 sobra, 35% livre) com ranking decrescente e fatura sem dupla contagem", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();
    authAdapter.registerToken("token-ana", {
      id: "user-ana",
      email: "ana@dindin.app",
      displayName: "Ana",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const me = (await meRes.json()) as {
      categories: Array<{ id: string; flavor: string }>;
    };
    const catByFlavor = new Map(me.categories.map((c) => [c.flavor, c.id]));

    storageAdapter.seedCards([
      {
        id: "card-nubank",
        userId: "user-ana",
        name: "Nubank",
        color: "acai",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ]);

    const ts = "2026-12-01T10:00:00.000Z";
    storageAdapter.seedEntries([
      {
        id: "ent-sal",
        userId: "user-ana",
        kind: "income",
        amountCents: 460000,
        occurredOn: "2026-12-05",
        competencia: "2026-12",
        description: "Salário",
        categoryId: null,
        cardId: null,
        recurrenceId: "rec-sal",
        recurrenceMonth: "2026-12",
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-extra",
        userId: "user-ana",
        kind: "income",
        amountCents: 60000,
        occurredOn: "2026-12-12",
        competencia: "2026-12",
        description: "Extra",
        categoryId: null,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-moradia",
        userId: "user-ana",
        kind: "expense",
        amountCents: 155000,
        occurredOn: "2026-12-05",
        competencia: "2026-12",
        description: "Aluguel",
        categoryId: catByFlavor.get("goiaba")!,
        cardId: null,
        recurrenceId: "rec-aluguel",
        recurrenceMonth: "2026-12",
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-mercado-1",
        userId: "user-ana",
        kind: "expense",
        amountCents: 52000,
        occurredOn: "2026-12-08",
        competencia: "2026-12",
        description: "Supermercado",
        categoryId: catByFlavor.get("maracuja")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-mercado-2",
        userId: "user-ana",
        kind: "expense",
        amountCents: 26000,
        occurredOn: "2026-12-15",
        competencia: "2026-12",
        description: "Padaria",
        categoryId: catByFlavor.get("maracuja")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-transp-1",
        userId: "user-ana",
        kind: "expense",
        amountCents: 28000,
        occurredOn: "2026-12-09",
        competencia: "2026-12",
        description: "Combustível",
        categoryId: catByFlavor.get("ceu")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-transp-2",
        userId: "user-ana",
        kind: "expense",
        amountCents: 14000,
        occurredOn: "2026-12-14",
        competencia: "2026-12",
        description: "Uber",
        categoryId: catByFlavor.get("ceu")!,
        cardId: "card-nubank",
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-lazer-1",
        userId: "user-ana",
        kind: "expense",
        amountCents: 24000,
        occurredOn: "2026-12-13",
        competencia: "2026-12",
        description: "Cinema",
        categoryId: catByFlavor.get("acai")!,
        cardId: "card-nubank",
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-lazer-2",
        userId: "user-ana",
        kind: "expense",
        amountCents: 12000,
        occurredOn: "2026-12-18",
        competencia: "2026-12",
        description: "Passeio",
        categoryId: catByFlavor.get("acai")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-assin-1",
        userId: "user-ana",
        kind: "expense",
        amountCents: 6000,
        occurredOn: "2026-12-10",
        competencia: "2026-12",
        description: "Netflix",
        categoryId: catByFlavor.get("cupuacu")!,
        cardId: "card-nubank",
        recurrenceId: "rec-netflix",
        recurrenceMonth: "2026-12",
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-assin-2",
        userId: "user-ana",
        kind: "expense",
        amountCents: 10000,
        occurredOn: "2026-12-12",
        competencia: "2026-12",
        description: "Google AI Pro",
        categoryId: catByFlavor.get("cupuacu")!,
        cardId: "card-nubank",
        recurrenceId: "rec-google",
        recurrenceMonth: "2026-12",
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "ent-assin-3",
        userId: "user-ana",
        kind: "expense",
        amountCents: 9000,
        occurredOn: "2026-12-15",
        competencia: "2026-12",
        description: "Spotify",
        categoryId: catByFlavor.get("cupuacu")!,
        cardId: "card-nubank",
        recurrenceId: "rec-spotify",
        recurrenceMonth: "2026-12",
        createdAt: ts,
        updatedAt: ts,
      },
    ]);

    const res = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(res.status).toBe(200);

    const body = (await res.json()) as MonthSummaryResponse;
    expect(body.incomeCents).toBe(520000);
    // Apenas gastos fora do cartão somam no total (1550 + 780 + 280 + 120 = 2730);
    // os 5 itens no cartão (630) ficam exclusivamente em Faturas
    expect(body.expenseCents).toBe(273000);
    expect(body.sobraCents).toBe(247000);
    expect(body.incomeCount).toBe(2);
    expect(body.expenseCount).toBe(5);
    expect(body.status).toBe("positive");
    expect(body.committedPercent).toBe(53);
    expect(body.freePercent).toBe(47);
    expect(body.exceededPercent).toBe(0);

    expect(
      body.categoryBreakdown.map(
        (item: {
          category: { name: string };
          amountCents: number;
          percentOfExpenses: number;
        }) => [item.category.name, item.amountCents, item.percentOfExpenses],
      ),
    ).toEqual([
      ["Moradia", 155000, 57],
      ["Mercado", 78000, 29],
      ["Transporte", 28000, 10],
      ["Lazer", 12000, 4],
    ]);

    expect(
      body.tubeSegments.map(
        (seg: { flavor: string; amountCents: number; percent: number }) => [
          seg.flavor,
          seg.amountCents,
          seg.percent,
        ],
      ),
    ).toEqual([
      ["goiaba", 155000, 30],
      ["maracuja", 78000, 15],
      ["ceu", 28000, 5],
      ["acai", 12000, 2],
      ["limao", 247000, 48],
    ]);

    expect(body.closing).toEqual({
      dailyAverageCents: 45500,
      committedPercent: 53,
      projectedSobraCents: 247000,
    });

    expect(body.invoices).toHaveLength(1);
    expect(body.invoices[0]?.totalCents).toBe(63000);
    expect(body.invoices[0]?.fixedCount).toBe(3);
    expect(
      body.invoices[0]?.items
        .slice(0, 3)
        .every((i) => i.isFixed),
    ).toBe(true);
    expect(body.entries[0]?.occurredOn).toBe("2026-12-18");
  });

  it("calcula estado exceeded (sobra negativa, sem Limão no Tubo) e no_income com gastos, além de isolar competências e usuários", async () => {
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
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const meAna = (await (
      await app.request("/api/me", {
        headers: { Authorization: "Bearer token-ana" },
      })
    ).json()) as { categories: Array<{ id: string; flavor: string }> };
    const catByFlavor = new Map(meAna.categories.map((c) => [c.flavor, c.id]));

    const ts = "2026-11-10T10:00:00.000Z";
    storageAdapter.seedEntries([
      {
        id: "nov-inc",
        userId: "user-ana",
        kind: "income",
        amountCents: 200000,
        occurredOn: "2026-11-05",
        competencia: "2026-11",
        description: "Salário",
        categoryId: null,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "nov-moradia",
        userId: "user-ana",
        kind: "expense",
        amountCents: 180000,
        occurredOn: "2026-11-06",
        competencia: "2026-11",
        description: "Aluguel",
        categoryId: catByFlavor.get("goiaba")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "nov-mercado",
        userId: "user-ana",
        kind: "expense",
        amountCents: 70000,
        occurredOn: "2026-11-10",
        competencia: "2026-11",
        description: "Mercado",
        categoryId: catByFlavor.get("maracuja")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
      {
        id: "jan-lazer",
        userId: "user-ana",
        kind: "expense",
        amountCents: 50000,
        occurredOn: "2027-01-03",
        competencia: "2027-01",
        description: "Viagem",
        categoryId: catByFlavor.get("acai")!,
        cardId: null,
        recurrenceId: null,
        recurrenceMonth: null,
        createdAt: ts,
        updatedAt: ts,
      },
    ]);

    const novRes = await app.request("/api/months/2026-11", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const novBody = (await novRes.json()) as MonthSummaryResponse;
    expect(novBody.status).toBe("exceeded");
    expect(novBody.sobraCents).toBe(-50000);
    expect(novBody.committedPercent).toBe(125);
    expect(novBody.freePercent).toBe(0);
    expect(novBody.exceededPercent).toBe(25);
    expect(novBody.tubeSegments).toEqual([
      {
        id: catByFlavor.get("goiaba"),
        label: "Moradia",
        flavor: "goiaba",
        amountCents: 180000,
        percent: 72,
      },
      {
        id: catByFlavor.get("maracuja"),
        label: "Mercado",
        flavor: "maracuja",
        amountCents: 70000,
        percent: 28,
      },
    ]);
    expect(novBody.closing.dailyAverageCents).toBe(8333);

    const janRes = await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const janBody = (await janRes.json()) as MonthSummaryResponse;
    expect(janBody.status).toBe("no_income");
    expect(janBody.sobraCents).toBe(-50000);
    expect(janBody.exceededPercent).toBe(0);
    expect(janBody.tubeSegments).toHaveLength(1);
    expect(janBody.tubeSegments[0]?.flavor).toBe("acai");
    expect(janBody.closing.dailyAverageCents).toBe(Math.round(50000 / 31));

    const decRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(((await decRes.json()) as MonthSummaryResponse).expenseCount).toBe(0);

    const brunoNov = await app.request("/api/months/2026-11", {
      headers: { Authorization: "Bearer token-bruno" },
    });
    expect(((await brunoNov.json()) as MonthSummaryResponse).expenseCount).toBe(0);

    expect(shiftCompetencia("2026-12", 1)).toBe("2027-01");
    expect(shiftCompetencia("2026-01", -1)).toBe("2025-12");
    expect(getCurrentCompetencia(new Date("2026-12-06T12:00:00.000Z"))).toBe(
      "2026-12",
    );
    expect(
      formatCompetenciaShort("2026-12", new Date("2026-12-06T12:00:00.000Z")),
    ).toBe("Dezembro");
    expect(
      formatCompetenciaShort("2027-01", new Date("2026-12-06T12:00:00.000Z")),
    ).toBe("Jan 2027");
  });
});
