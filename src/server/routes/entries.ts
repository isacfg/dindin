import { Hono } from "hono";
import {
  createEntryRequestSchema,
  updateEntryRequestSchema,
  type Competencia,
  type CreateEntryResponse,
  type DeleteEntryResponse,
  type UpdateEntryResponse,
  type UpdateEntryStoragePatch,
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

  router.patch("/entries/:id", requireAuth, async (c) => {
    let rawJson: unknown;
    try {
      rawJson = await c.req.json();
    } catch {
      return c.json(
        errorResponse("VALIDATION_ERROR", "Corpo JSON inválido."),
        400,
      );
    }

    const parsed = updateEntryRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      const message =
        parsed.error.issues[0]?.message ?? "Dados do lançamento inválidos.";
      return c.json(errorResponse("VALIDATION_ERROR", message), 400);
    }

    const input = parsed.data;
    const entryId = c.req.param("id");
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });
    const existing = await storage.getEntryById(user.id, entryId);
    if (!existing) {
      return c.json(
        errorResponse("ENTRY_NOT_FOUND", "Lançamento não encontrado."),
        404,
      );
    }

    const patch: UpdateEntryStoragePatch = {};

    if (input.amountCents !== undefined) {
      patch.amountCents = input.amountCents;
    }

    if (input.occurredOn !== undefined) {
      patch.occurredOn = input.occurredOn;
      patch.competencia = input.occurredOn.slice(0, 7) as Competencia;
    }

    let resolvedCategoryName: string | undefined;

    if (existing.kind === "expense") {
      if (input.categoryId !== undefined) {
        if (input.categoryId === null) {
          return c.json(
            errorResponse(
              "INVALID_CATEGORY",
              "Gasto exige uma categoria válida.",
            ),
            400,
          );
        }
        const category = onboarding.categories.find(
          (cat) => cat.id === input.categoryId,
        );
        if (!category) {
          return c.json(
            errorResponse("INVALID_CATEGORY", "Categoria não encontrada."),
            400,
          );
        }
        patch.categoryId = category.id;
        resolvedCategoryName = category.name;
      } else if (existing.categoryId) {
        resolvedCategoryName = onboarding.categories.find(
          (cat) => cat.id === existing.categoryId,
        )?.name;
      }

      if (input.cardId !== undefined) {
        if (input.cardId === null) {
          patch.cardId = null;
        } else {
          const cards = await storage.listCards(user.id);
          const card = cards.find((item) => item.id === input.cardId);
          if (!card) {
            return c.json(
              errorResponse("INVALID_CARD", "Cartão não encontrado."),
              400,
            );
          }
          patch.cardId = card.id;
        }
      }
    } else {
      if (input.categoryId !== undefined && input.categoryId !== null) {
        return c.json(
          errorResponse("VALIDATION_ERROR", "Ganho não deve informar categoria."),
          400,
        );
      }
      if (input.cardId !== undefined && input.cardId !== null) {
        return c.json(
          errorResponse("VALIDATION_ERROR", "Ganho não deve informar cartão."),
          400,
        );
      }
    }

    if (input.description !== undefined) {
      const trimmed = input.description.trim();
      const defaultDescription =
        existing.kind === "expense"
          ? (resolvedCategoryName ?? "Gasto")
          : "Renda";
      patch.description = trimmed || defaultDescription;
    }

    const updated = await storage.updateEntry(user.id, entryId, patch, now);
    if (!updated) {
      return c.json(
        errorResponse("ENTRY_NOT_FOUND", "Lançamento não encontrado."),
        404,
      );
    }

    const responseBody: UpdateEntryResponse = { entry: updated };
    return c.json(responseBody, 200);
  });

  router.delete("/entries/:id", requireAuth, async (c) => {
    const entryId = c.req.param("id");
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });
    const deleted = await storage.deleteEntry(user.id, entryId);
    if (!deleted) {
      return c.json(
        errorResponse("ENTRY_NOT_FOUND", "Lançamento não encontrado."),
        404,
      );
    }

    const responseBody: DeleteEntryResponse = { deletedEntryId: entryId };
    return c.json(responseBody, 200);
  });

  return router;
}
