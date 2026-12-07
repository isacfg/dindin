import { Hono } from "hono";
import {
  updateProfileRequestSchema,
  type ProfileResponse,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

export function createProfileRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/profile", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });
    const payload: ProfileResponse = { profile: onboarding.profile };
    return c.json(payload, 200);
  });

  router.patch("/profile", requireAuth, async (c) => {
    const parsed = await parseJsonBody(c.req.raw, updateProfileRequestSchema, {
      fallbackMessage: "Dados de perfil inválidos.",
    });
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });
    const currentProfile = onboarding.profile;

    const updatedProfile = await storage.upsertProfile({
      ...currentProfile,
      ...(parsed.data.theme !== undefined ? { theme: parsed.data.theme } : {}),
      ...(parsed.data.mascotFlavor !== undefined
        ? { mascotFlavor: parsed.data.mascotFlavor }
        : {}),
      ...(parsed.data.displayName !== undefined
        ? { displayName: parsed.data.displayName }
        : {}),
      updatedAt: now.toISOString(),
    });

    const payload: ProfileResponse = { profile: updatedProfile };
    return c.json(payload, 200);
  });

  return router;
}
