import { Hono } from "hono";
import {
  createEntryRequestSchema,
  type Competencia,
  type CreateEntryResponse,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";

function errorResponse(
  code: string,
  message: string,
): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

export function createEntriesRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.post("/entries", requireAuth, async (c) => {
    let rawJson: unknown;
    try {
      rawJson = await c.req.json();
    } catch {
      return c.json(
        errorResponse("VALIDATION_ERROR", "Corpo JSON inválido."),
        400,
      );
    }

    const parsed = createEntryRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message ?? "Dados do lançamento inválidos.";
      return c.json(errorResponse("VALIDATION_ERROR", message), 400);
    }

    const input = parsed.data;
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });

    let resolvedCategoryId: string | null = null;
    let resolvedCardId: string | null = null;
    let defaultDescription = "Renda";

    if (input.kind === "expense") {
      const category = onboarding.categories.find(
        (cat) => cat.id === input.categoryId,
      );
      if (!category) {
        return c.json(
          errorResponse("INVALID_CATEGORY", "Categoria não encontrada."),
          400,
        );
      }
      resolvedCategoryId = category.id;
      defaultDescription = category.name;

      if (input.cardId) {
        const cards = await storage.listCards(user.id);
        const card = cards.find((item) => item.id === input.cardId);
        if (!card) {
          return c.json(
            errorResponse("INVALID_CARD", "Cartão não encontrado."),
            400,
          );
        }
        resolvedCardId = card.id;
      }
    }

    const trimmedDescription = input.description?.trim() ?? "";
    const description = trimmedDescription || defaultDescription;
    const competencia = input.occurredOn.slice(0, 7) as Competencia;

    const entry = await storage.createEntry(
      user.id,
      {
        kind: input.kind,
        amountCents: input.amountCents,
        occurredOn: input.occurredOn,
        competencia,
        description,
        categoryId: resolvedCategoryId,
        cardId: resolvedCardId,
      },
      now,
    );

    const responseBody: CreateEntryResponse = { entry };
    return c.json(responseBody, 201);
  });

  return router;
}
