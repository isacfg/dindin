import { Hono } from "hono";
import { onboardingRequestSchema } from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

export function createSessionRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.post("/onboarding", requireAuth, async (c) => {
    const parsed = await parseJsonBody(c.req.raw, onboardingRequestSchema, {
      allowEmpty: true,
      fallbackMessage: "Dados de onboarding inválidos.",
    });
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const result = await ensureUserOnboarding(storage, user, {
      displayName: parsed.data.displayName,
      now,
    });

    return c.json(result, 200);
  });

  router.get("/agent-data/months", requireAuth, async c => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    return c.json({ months: await storage.listEntryMonths(user.id) });
  });

  router.get("/agent-data/recurrences", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    return c.json({ recurrences: await storage.listRecurrences(user.id) });
  });

  router.get("/me", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const result = await ensureUserOnboarding(storage, user, { now });
    return c.json(result, 200);
  });

  return router;
}
