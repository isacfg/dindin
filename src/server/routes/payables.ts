import { Hono, type Handler } from "hono";
import { savePayableSchema, type Competencia } from "../../shared/domain.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

export function createPayablesRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/payables", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    return c.json({ entries: await storage.listPayables(user.id) });
  });

  const savePayable: Handler<AppBindings> = async (c) => {
    const entryId = c.req.param("id");
    const parsed = await parseJsonBody(c.req.raw, savePayableSchema);
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();
    const { description, categoryId, amountCents, ...payable } = parsed.data;
    if (payable.paidOn && payable.paidOn > now.toISOString().slice(0, 10)) {
      return c.json(errorResponse("VALIDATION_ERROR", "A data do pagamento deve ser hoje ou anterior."), 400);
    }
    if (entryId && !(await storage.getEntryById(user.id, entryId))?.payable) {
      return c.json(errorResponse("ENTRY_NOT_FOUND", "Conta não encontrada."), 404);
    }
    const { categories } = await ensureUserOnboarding(storage, user, { now });
    if (!categories.some(category => category.id === categoryId)) {
      return c.json(errorResponse("INVALID_CATEGORY", "Categoria não encontrada."), 400);
    }

    const occurredOn = payable.paidOn ?? payable.dueOn;
    const values = {
      description,
      categoryId,
      amountCents,
      payable,
      occurredOn,
      competencia: occurredOn.slice(0, 7) as Competencia,
    };
    if (entryId) {
      const entry = await storage.updateEntry(user.id, entryId, values, now);
      return entry
        ? c.json({ entry })
        : c.json(errorResponse("ENTRY_NOT_FOUND", "Conta não encontrada."), 404);
    }

    const entry = await storage.createEntry(user.id, { ...values, kind: "expense", cardId: null }, now);
    return c.json({ entry }, 201);
  };

  router.post("/payables", requireAuth, savePayable);
  router.patch("/payables/:id", requireAuth, savePayable);

  return router;
}
