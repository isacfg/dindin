import { Hono } from "hono";
import {
  updateProfileRequestSchema,
  type ProfileResponse,
  type UpdateProfileRequest,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";

async function parseUpdateProfileBody(
  request: Request,
): Promise<
  { ok: true; data: UpdateProfileRequest } | { ok: false; message: string }
> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return { ok: false, message: "Corpo JSON inválido." };
  }

  const parsed = updateProfileRequestSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados de perfil inválidos.",
    };
  }

  return { ok: true, data: parsed.data };
}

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
    const parsed = await parseUpdateProfileBody(c.req.raw);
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
