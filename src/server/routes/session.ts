import { Hono } from "hono";
import { onboardingRequestSchema } from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";

async function parseOptionalOnboardingBody(
  request: Request,
): Promise<{ ok: true; displayName?: string } | { ok: false; message: string }> {
  const rawText = await request.text();
  if (!rawText.trim()) {
    return { ok: true };
  }

  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return { ok: false, message: "Corpo JSON inválido." };
  }

  const parsed = onboardingRequestSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dados de onboarding inválidos.",
    };
  }

  return { ok: true, displayName: parsed.data.displayName };
}

export function createSessionRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.post("/onboarding", requireAuth, async (c) => {
    const parsed = await parseOptionalOnboardingBody(c.req.raw);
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

    const result = await ensureUserOnboarding(storage, user, {
      displayName: parsed.displayName,
      now,
    });

    return c.json(result, 200);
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
