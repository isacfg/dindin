import { describe, expect, it } from "vitest";
import type {
  CardResponse,
  CardsListResponse,
  CreateEntryResponse,
  DeleteCardResponse,
  MonthSummaryResponse,
} from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

const FIXED_NOW = new Date("2026-12-18T12:00:00.000Z");

function createTestHarness(nowDate = FIXED_NOW) {
  const authAdapter = new InMemoryAuthAdapter();
  const storageAdapter = new InMemoryStorageAdapter();
  authAdapter.registerToken("token-ana", {
    id: "user-ana",
    email: "ana@dindin.app",
    displayName: "Ana Silva",
  });
  authAdapter.registerToken("token-bruno", {
    id: "user-bruno",
    email: "bruno@dindin.app",
    displayName: "Bruno Costa",
  });

  const app = createApp({
    authAdapter,
    storageAdapter,
    now: () => nowDate,
  });

  return { app, storageAdapter };
}

async function readJson<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

describe("Seam 1 · Cartões e Fatura Destrinchada sem Dupla Contagem (UC-11)", () => {
  it("executa CRUD completo de cartões (/api/cards) validando cor curada, nome único case-insensitive e isolamento por usuário", async () => {
    const { app } = createTestHarness();

    const unauth = await app.request("/api/cards");
    expect(unauth.status).toBe(401);

    // Lista inicial vazia
    const initialListRes = await app.request("/api/cards", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(initialListRes.status).toBe(200);
    const initialList = await readJson<CardsListResponse>(initialListRes);
    expect(initialList.cards).toEqual([]);
    expect(initialList.entryCounts).toEqual({});

    // Rejeita cor Limão (400) e nome vazio (400)
    const limaoRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nubank", color: "limao" }),
    });
    expect(limaoRes.status).toBe(400);
    expect(await readJson(limaoRes)).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });

    const emptyNameRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "   ", color: "acai" }),
    });
    expect(emptyNameRes.status).toBe(400);

    // Cria cartão Nubank (Açaí) e Itaú (Maracujá)
    const createNubankRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "  Nubank  ", color: "acai" }),
    });
    expect(createNubankRes.status).toBe(201);
    const { card: nubank } = await readJson<CardResponse>(createNubankRes);
    expect(nubank.name).toBe("Nubank");
    expect(nubank.color).toBe("acai");

    const createItauRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Itaú", color: "maracuja" }),
    });
    expect(createItauRes.status).toBe(201);
    const { card: itau } = await readJson<CardResponse>(createItauRes);

    // Rejeita duplicado case-insensitive (409)
    const dupRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "nubank", color: "grafite" }),
    });
    expect(dupRes.status).toBe(409);
    expect(await readJson(dupRes)).toMatchObject({
      error: { code: "CARD_DUPLICATE" },
    });

    // Outro usuário (Bruno) pode criar seu próprio "Nubank" sem conflito e não vê o de Ana
    const brunoCreateRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-bruno",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nubank", color: "grafite" }),
    });
    expect(brunoCreateRes.status).toBe(201);

    const brunoPatchAnaRes = await app.request(`/api/cards/${nubank.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-bruno",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Hackeado" }),
    });
    expect(brunoPatchAnaRes.status).toBe(404);
    expect(await readJson(brunoPatchAnaRes)).toMatchObject({
      error: { code: "CARD_NOT_FOUND" },
    });

    // PATCH permite manter o mesmo nome mudando a cor, e bloqueia colisão com outro cartão
    const patchSameNameRes = await app.request(`/api/cards/${nubank.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nubank", color: "ceu" }),
    });
    expect(patchSameNameRes.status).toBe(200);
    const { card: updatedNubank } =
      await readJson<CardResponse>(patchSameNameRes);
    expect(updatedNubank.color).toBe("ceu");

    const patchCollisionRes = await app.request(`/api/cards/${itau.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "NUBANK" }),
    });
    expect(patchCollisionRes.status).toBe(409);

    const patchNotFoundRes = await app.request("/api/cards/inexistente", {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ color: "goiaba" }),
    });
    expect(patchNotFoundRes.status).toBe(404);

    // DELETE de cartão inexistente ou de outro usuário -> 404
    const brunoDeleteAnaRes = await app.request(`/api/cards/${nubank.id}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer token-bruno" },
    });
    expect(brunoDeleteAnaRes.status).toBe(404);

    // DELETE com sucesso
    const deleteItauRes = await app.request(`/api/cards/${itau.id}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(deleteItauRes.status).toBe(200);
    const deletedBody = await readJson<DeleteCardResponse>(deleteItauRes);
    expect(deletedBody.deletedCardId).toBe(itau.id);
    expect(deletedBody.unlinkedEntriesCount).toBe(0);
    expect(deletedBody.cards.map((c) => c.id)).toEqual([nubank.id]);
  });

  it("prova a invariante anti-dupla-contagem e projeta assinaturas fixas dentro da Fatura em competências futuras", async () => {
    const { app } = createTestHarness();

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const me = await readJson<{
      categories: Array<{ id: string; flavor: string }>;
    }>(meRes);
    const catByFlavor = new Map(me.categories.map((c) => [c.flavor, c.id]));
    const assinaturasId = catByFlavor.get("cupuacu")!;
    const transporteId = catByFlavor.get("ceu")!;
    const lazerId = catByFlavor.get("acai")!;

    // Cria cartão Nubank
    const cardRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nubank", color: "acai" }),
    });
    const { card: nubank } = await readJson<CardResponse>(cardRes);

    // Renda fixa de R$ 5.000,00
    await app.request("/api/entries", {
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
        isFixed: true,
      }),
    });

    // Cria gastos SEM cartão primeiro para estabelecer o baseline sem cartão
    const netflixRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 5990,
        occurredOn: "2026-12-10",
        categoryId: assinaturasId,
        description: "Netflix",
        isFixed: true,
      }),
    });
    const { entry: netflix } = await readJson<CreateEntryResponse>(netflixRes);

    const googleAiRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 9990,
        occurredOn: "2026-12-12",
        categoryId: assinaturasId,
        description: "Google AI Pro",
        isFixed: true,
      }),
    });
    const { entry: googleAi } =
      await readJson<CreateEntryResponse>(googleAiRes);

    const uberRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 4200,
        occurredOn: "2026-12-14",
        categoryId: transporteId,
        description: "Uber",
      }),
    });
    const { entry: uber } = await readJson<CreateEntryResponse>(uberRes);

    // Gasto direto fora do cartão
    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 12000,
        occurredOn: "2026-12-15",
        categoryId: lazerId,
        description: "Cinema",
      }),
    });

    const baselineSummaryRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const baseline = await readJson<MonthSummaryResponse>(baselineSummaryRes);
    expect(baseline.invoices).toEqual([]);
    expect(baseline.expenseCents).toBe(5990 + 9990 + 4200 + 12000);

    // Vincula Netflix, Google AI Pro (com scope=this_and_future) e Uber ao cartão Nubank
    for (const id of [netflix.id, googleAi.id]) {
      const patchRes = await app.request(`/api/entries/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer token-ana",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          cardId: nubank.id,
          scope: "this_and_future",
        }),
      });
      expect(patchRes.status).toBe(200);
    }

    const patchUberRes = await app.request(`/api/entries/${uber.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ cardId: nubank.id }),
    });
    expect(patchUberRes.status).toBe(200);

    // Reconsulta Dezembro: itens vinculados ao cartão saem do total de gastos/categorias
    // e passam a aparecer exclusivamente na Fatura Nubank (apenas Cinema R$ 120,00 fica nos gastos diretos)
    const withCardRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const withCard = await readJson<MonthSummaryResponse>(withCardRes);

    expect(withCard.expenseCents).toBe(12000);
    expect(withCard.sobraCents).toBe(500000 - 12000);
    expect(withCard.categoryBreakdown.map((c) => [c.category.name, c.amountCents])).toEqual([
      ["Lazer", 12000],
    ]);

    // Fatura Nubank em Dezembro tem total exato = soma dos 3 itens, sendo 2 fixos
    expect(withCard.invoices).toHaveLength(1);
    const decInvoice = withCard.invoices[0]!;
    expect(decInvoice.card.id).toBe(nubank.id);
    expect(decInvoice.fixedCount).toBe(2);
    expect(decInvoice.items).toHaveLength(3);
    expect(decInvoice.totalCents).toBe(5990 + 9990 + 4200);
    expect(decInvoice.totalCents).toBe(
      decInvoice.items.reduce((sum, item) => sum + item.entry.amountCents, 0),
    );

    // Verifica contagem em GET /api/cards
    const cardsListRes = await app.request("/api/cards", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const cardsList = await readJson<CardsListResponse>(cardsListRes);
    expect(cardsList.entryCounts[nubank.id]).toBe(3);

    // Navega para 2027-01 e 2027-02: assinaturas fixas projetam automaticamente na Fatura Nubank
    for (const futureMonth of ["2027-01", "2027-02"]) {
      const futureRes = await app.request(`/api/months/${futureMonth}`, {
        headers: { Authorization: "Bearer token-ana" },
      });
      expect(futureRes.status).toBe(200);
      const futureSummary = await readJson<MonthSummaryResponse>(futureRes);

      expect(futureSummary.expenseCents).toBe(0);
      expect(futureSummary.invoices).toHaveLength(1);
      const futureInvoice = futureSummary.invoices[0]!;
      expect(futureInvoice.card.id).toBe(nubank.id);
      expect(futureInvoice.fixedCount).toBe(2);
      expect(futureInvoice.totalCents).toBe(5990 + 9990);
      expect(futureInvoice.items.map((i) => i.entry.description)).toEqual(
        expect.arrayContaining(["Netflix", "Google AI Pro"]),
      );
    }
  });

  it("ao excluir cartão com lançamentos e recorrências vinculadas, desvincula todos preservando 100% dos gastos e projeções futuras", async () => {
    const { app } = createTestHarness();

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const me = await readJson<{
      categories: Array<{ id: string; flavor: string }>;
    }>(meRes);
    const assinaturasId = me.categories.find(
      (c) => c.flavor === "cupuacu",
    )!.id;
    const mercadoId = me.categories.find((c) => c.flavor === "maracuja")!.id;

    const cardRes = await app.request("/api/cards", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nubank", color: "acai" }),
    });
    const { card: nubank } = await readJson<CardResponse>(cardRes);

    // 1 assinatura fixa + 1 compra avulsa no cartão
    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 5990,
        occurredOn: "2026-12-10",
        categoryId: assinaturasId,
        cardId: nubank.id,
        description: "Netflix",
        isFixed: true,
      }),
    });

    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 18500,
        occurredOn: "2026-12-15",
        categoryId: mercadoId,
        cardId: nubank.id,
        description: "Mercado no cartão",
      }),
    });

    // Exclui o cartão
    const deleteRes = await app.request(`/api/cards/${nubank.id}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(deleteRes.status).toBe(200);
    const deleteBody = await readJson<DeleteCardResponse>(deleteRes);
    expect(deleteBody.deletedCardId).toBe(nubank.id);
    // 2 entries + 1 recurrence desvinculados = 3
    expect(deleteBody.unlinkedEntriesCount).toBe(3);
    expect(deleteBody.cards).toEqual([]);

    // Dezembro preserva 100% dos valores como gastos diretos (cardId: null)
    const decRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const decSummary = await readJson<MonthSummaryResponse>(decRes);
    expect(decSummary.expenseCents).toBe(5990 + 18500);
    expect(decSummary.invoices).toEqual([]);
    expect(decSummary.entries.every((entry) => entry.cardId === null)).toBe(
      true,
    );

    // 2027-01 preserva a assinatura fixa como gasto direto sem cartão
    const janRes = await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const janSummary = await readJson<MonthSummaryResponse>(janRes);
    expect(janSummary.expenseCents).toBe(5990);
    expect(janSummary.invoices).toEqual([]);
    expect(janSummary.entries).toHaveLength(1);
    expect(janSummary.entries[0]?.description).toBe("Netflix");
    expect(janSummary.entries[0]?.cardId).toBeNull();
  });
});
