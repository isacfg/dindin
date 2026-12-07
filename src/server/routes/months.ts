import { Hono } from "hono";
import {
  clampDateToCompetencia,
  competenciaSchema,
  shiftCompetencia,
  summarizeCompetencia,
  type CopyPreviousIncomeResponse,
  type Entry,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { materializeRecurrencesForCompetencia } from "../services/recurrences.ts";

export function createMonthsRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/months/:month", requireAuth, async (c) => {
    const rawMonth = c.req.param("month");
    const parsedMonth = competenciaSchema.safeParse(rawMonth);

    if (!parsedMonth.success) {
      return c.json(
        {
          error: {
            code: "INVALID_COMPETENCIA",
            message: "Competência inválida. Use o formato YYYY-MM.",
          },
        },
        400,
      );
    }

    const competencia = parsedMonth.data;
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });
    const previousCompetencia = shiftCompetencia(competencia, -1);
    const [cards, entries, previousMonthEntries] = await Promise.all([
      storage.listCards(user.id),
      materializeRecurrencesForCompetencia(storage, user.id, competencia, now),
      materializeRecurrencesForCompetencia(
        storage,
        user.id,
        previousCompetencia,
        now,
      ),
    ]);

    const summary = summarizeCompetencia({
      competencia,
      entries,
      previousMonthEntries,
      categories: onboarding.categories,
      cards,
      now,
    });

    return c.json(summary, 200);
  });

  router.post("/months/:month/copy-previous-income", requireAuth, async (c) => {
    const rawMonth = c.req.param("month");
    const parsedMonth = competenciaSchema.safeParse(rawMonth);

    if (!parsedMonth.success) {
      return c.json(
        {
          error: {
            code: "INVALID_COMPETENCIA",
            message: "Competência inválida. Use o formato YYYY-MM.",
          },
        },
        400,
      );
    }

    const competencia = parsedMonth.data;
    const sourceCompetencia = shiftCompetencia(competencia, -1);
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const [targetEntries, sourceEntries] = await Promise.all([
      materializeRecurrencesForCompetencia(storage, user.id, competencia, now),
      materializeRecurrencesForCompetencia(
        storage,
        user.id,
        sourceCompetencia,
        now,
      ),
    ]);

    const targetHasIncome = targetEntries.some(
      (entry) => entry.kind === "income",
    );
    if (targetHasIncome) {
      return c.json(
        {
          error: {
            code: "MONTH_ALREADY_HAS_INCOME",
            message: "Esta competência já possui renda cadastrada.",
          },
        },
        409,
      );
    }

    const previousIncomes = sourceEntries.filter(
      (entry) => entry.kind === "income",
    );
    if (previousIncomes.length === 0) {
      return c.json(
        {
          error: {
            code: "PREVIOUS_INCOME_NOT_FOUND",
            message: "Nenhuma renda encontrada no mês anterior.",
          },
        },
        404,
      );
    }

    const created: Entry[] = [];
    for (const source of previousIncomes) {
      const entry = await storage.createEntry(
        user.id,
        {
          kind: "income",
          amountCents: source.amountCents,
          occurredOn: clampDateToCompetencia(source.occurredOn, competencia),
          competencia,
          description: source.description,
          categoryId: null,
          cardId: null,
        },
        now,
      );
      created.push(entry);
    }

    const responseBody: CopyPreviousIncomeResponse = {
      competencia,
      sourceCompetencia,
      entries: created,
    };
    return c.json(responseBody, 201);
  });

  return router;
}
