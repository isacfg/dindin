import { Hono } from "hono";
import { competenciaSchema, summarizeCompetencia } from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";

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
    const [cards, entries] = await Promise.all([
      storage.listCards(user.id),
      storage.listEntriesByCompetencia(user.id, competencia),
    ]);

    const summary = summarizeCompetencia({
      competencia,
      entries,
      categories: onboarding.categories,
      cards,
      now,
    });

    return c.json(summary, 200);
  });

  return router;
}
