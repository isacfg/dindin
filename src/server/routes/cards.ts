import { Hono } from "hono";
import type { z } from "zod";
import {
  createCardRequestSchema,
  updateCardRequestSchema,
  type Card,
  type CardResponse,
  type CardsListResponse,
  type DeleteCardResponse,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function hasDuplicateCardName(
  cards: readonly Card[],
  candidateName: string,
  ignoreCardId?: string,
): boolean {
  const normalized = normalizeName(candidateName);
  return cards.some(
    (card) =>
      card.id !== ignoreCardId && normalizeName(card.name) === normalized,
  );
}

async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, message: "Corpo JSON inválido." };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados do cartão inválidos.",
    };
  }

  return { ok: true, data: parsed.data };
}

export function createCardsRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/cards", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const [cards, entryCounts] = await Promise.all([
      storage.listCards(user.id),
      storage.countEntriesByCard(user.id),
    ]);

    const body: CardsListResponse = { cards, entryCounts };
    return c.json(body, 200);
  });

  router.post("/cards", requireAuth, async (c) => {
    const parsed = await parseJsonBody(c.req.raw, createCardRequestSchema);
    if (!parsed.ok) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.message,
          },
        },
        400,
      );
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });
    const existingCards = await storage.listCards(user.id);

    if (hasDuplicateCardName(existingCards, parsed.data.name)) {
      return c.json(
        {
          error: {
            code: "CARD_DUPLICATE",
            message: "Já existe um cartão com esse nome.",
          },
        },
        409,
      );
    }

    const card = await storage.createCard(user.id, parsed.data, now);
    const body: CardResponse = { card };
    return c.json(body, 201);
  });

  router.patch("/cards/:id", requireAuth, async (c) => {
    const cardId = c.req.param("id");
    const parsed = await parseJsonBody(c.req.raw, updateCardRequestSchema);
    if (!parsed.ok) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.message,
          },
        },
        400,
      );
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });
    const cards = await storage.listCards(user.id);
    const existing = cards.find((card) => card.id === cardId);
    if (!existing) {
      return c.json(
        {
          error: {
            code: "CARD_NOT_FOUND",
            message: "Cartão não encontrado.",
          },
        },
        404,
      );
    }

    if (
      parsed.data.name !== undefined &&
      hasDuplicateCardName(cards, parsed.data.name, cardId)
    ) {
      return c.json(
        {
          error: {
            code: "CARD_DUPLICATE",
            message: "Já existe um cartão com esse nome.",
          },
        },
        409,
      );
    }

    const updated = await storage.updateCard(user.id, cardId, parsed.data, now);
    if (!updated) {
      return c.json(
        {
          error: {
            code: "CARD_NOT_FOUND",
            message: "Cartão não encontrado.",
          },
        },
        404,
      );
    }

    const body: CardResponse = { card: updated };
    return c.json(body, 200);
  });

  router.delete("/cards/:id", requireAuth, async (c) => {
    const cardId = c.req.param("id");
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });
    const cards = await storage.listCards(user.id);
    const existing = cards.find((card) => card.id === cardId);
    if (!existing) {
      return c.json(
        {
          error: {
            code: "CARD_NOT_FOUND",
            message: "Cartão não encontrado.",
          },
        },
        404,
      );
    }

    const result = await storage.unlinkAndDeleteCard(user.id, cardId, now);
    if (!result.deleted) {
      return c.json(
        {
          error: {
            code: "CARD_NOT_FOUND",
            message: "Cartão não encontrado.",
          },
        },
        404,
      );
    }

    const updatedCards = await storage.listCards(user.id);
    const body: DeleteCardResponse = {
      deletedCardId: cardId,
      unlinkedEntriesCount: result.unlinkedEntriesCount,
      cards: updatedCards,
    };
    return c.json(body, 200);
  });

  return router;
}
