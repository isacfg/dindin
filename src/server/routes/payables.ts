import { Hono, type Handler } from "hono";
import { z } from "zod";
import { competenciaSchema, savePayableSchema, saveReceivableSchema, type Competencia } from "../../shared/domain.ts";
import { listFixedExpenses } from "../services/recurrences.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

export function createPayablesRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/payables", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")();
    const filter = competenciaSchema.optional().safeParse(c.req.query("month"));
    if (!filter.success) return c.json(errorResponse("VALIDATION_ERROR", "Mês inválido."), 400);
    const month = filter.data;
    const fixedFilter = competenciaSchema.optional().safeParse(c.req.query("fixedMonth"));
    if (!fixedFilter.success) return c.json(errorResponse("VALIDATION_ERROR", "Mês inválido."), 400);
    const fixedMonth = month ?? fixedFilter.data ?? c.get("now")().toISOString().slice(0, 7) as Competencia;
    const [entries, fixedExpenses] = await Promise.all([
      storage.listPayables(user.id),
      listFixedExpenses(storage, user.id, fixedMonth),
    ]);
    return c.json({ entries: month ? entries.filter(entry => entry.payable?.dueOn.startsWith(month)) : entries, fixedExpenses });
  });

  router.get("/receivables", requireAuth, async c => {
    const filter = competenciaSchema.optional().safeParse(c.req.query("month"));
    if (!filter.success) return c.json(errorResponse("VALIDATION_ERROR", "Mês inválido."), 400);
    const entries = await c.get("getStorage")().listReceivables(c.get("user").id);
    const month = filter.data;
    return c.json({ entries: month ? entries.filter(entry => entry.receivable?.dueOn.startsWith(month)) : entries });
  });

  router.post("/expense-classification", requireAuth, async c => {
    const input = await parseJsonBody(c.req.raw, z.object({ description: z.string().trim().min(1).max(120) }));
    if (!input.ok) return c.json(errorResponse("VALIDATION_ERROR", input.message), 400);
    const classify = c.get("classifyExpense");
    if (!classify) return c.json(errorResponse("CLASSIFIER_UNAVAILABLE", "Gemini Decision não está configurado."), 503);
    const user = c.get("user");
    const storage = c.get("getStorage")();
    const { categories } = await ensureUserOnboarding(storage, user, { now: c.get("now")() });
    try {
      return c.json(await classify(input.data.description, categories));
    } catch {
      return c.json(errorResponse("CLASSIFIER_UNAVAILABLE", "Gemini Decision está indisponível."), 503);
    }
  });

  const savePayable: Handler<AppBindings> = async (c) => {
    const entryId = c.req.param("id");
    const parsed = await parseJsonBody(c.req.raw, savePayableSchema);
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")();
    const now = c.get("now")();
    const { description, categoryId, amountCents, ...payable } = parsed.data;
    if (payable.paidOn && payable.paidOn > now.toISOString().slice(0, 10)) {
      return c.json(errorResponse("VALIDATION_ERROR", "A data do pagamento deve ser hoje ou anterior."), 400);
    }
    const existing = entryId ? await storage.getEntryById(user.id, entryId) : null;
    if (entryId && !existing?.payable) {
      return c.json(errorResponse("ENTRY_NOT_FOUND", "Conta não encontrada."), 404);
    }
    const { categories } = await ensureUserOnboarding(storage, user, { now });
    if (categoryId && !categories.some(category => category.id === categoryId)) {
      return c.json(errorResponse("INVALID_CATEGORY", "Categoria não encontrada."), 400);
    }

    const classify = c.get("classifyExpense");
    const previousSuggestion = existing?.description === description ? existing.payable?.suggestedEmoji : undefined;
    const decision = classify && (!categoryId || (!payable.emoji && !previousSuggestion))
      ? await classify(description, categoryId ? [] : categories).catch(() => null)
      : null;
    const selectedCategory = categoryId ?? decision?.categoryId;
    if (!selectedCategory || !categories.some(category => category.id === selectedCategory)) {
      return c.json(errorResponse("INVALID_CATEGORY", "Selecione uma categoria. O Gemini não encontrou uma opção adequada ou está indisponível."), 400);
    }
    const suggestedEmoji = decision?.emoji ?? previousSuggestion;

    const occurredOn = payable.paidOn ?? payable.dueOn;
    const values = {
      description,
      categoryId: selectedCategory,
      amountCents,
      payable: { ...payable, ...(suggestedEmoji ? { suggestedEmoji } : {}) },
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

  const saveReceivable: Handler<AppBindings> = async c => {
    const parsed = await parseJsonBody(c.req.raw, saveReceivableSchema);
    if (!parsed.ok) return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);

    const { id: userId } = c.get("user");
    const storage = c.get("getStorage")();
    const now = c.get("now")();
    const { description, amountCents, ...receivable } = parsed.data;
    if (receivable.receivedOn && receivable.receivedOn > now.toISOString().slice(0, 10)) {
      return c.json(errorResponse("VALIDATION_ERROR", "A data do recebimento deve ser hoje ou anterior."), 400);
    }

    const entryId = c.req.param("id");
    const existing = entryId ? await storage.getEntryById(userId, entryId) : null;
    if (entryId && !existing?.receivable) {
      return c.json(errorResponse("ENTRY_NOT_FOUND", "Conta não encontrada."), 404);
    }

    const classify = c.get("classifyExpense");
    const previousSuggestion = existing?.description === description ? existing.receivable?.suggestedEmoji : undefined;
    const decision = classify && !receivable.emoji && !previousSuggestion
      ? await classify(description, []).catch(() => null)
      : null;
    const suggestedEmoji = decision?.emoji ?? previousSuggestion;
    const occurredOn = receivable.receivedOn ?? receivable.dueOn;
    const values = {
      description,
      amountCents,
      receivable: { ...receivable, ...(suggestedEmoji ? { suggestedEmoji } : {}) },
      occurredOn,
      competencia: occurredOn.slice(0, 7) as Competencia,
    };
    if (entryId) {
      const entry = await storage.updateEntry(userId, entryId, values, now);
      return entry ? c.json({ entry }) : c.json(errorResponse("ENTRY_NOT_FOUND", "Conta não encontrada."), 404);
    }

    const entry = await storage.createEntry(userId, { ...values, kind: "income", categoryId: null, cardId: null }, now);
    return c.json({ entry }, 201);
  };

  router.post("/receivables", requireAuth, saveReceivable);
  router.patch("/receivables/:id", requireAuth, saveReceivable);

  return router;
}
