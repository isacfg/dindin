import { Hono } from "hono";
import {
  clampDateToCompetencia,
  competenciaSchema,
  monthOwnerScopeSchema,
  shiftCompetencia,
  summarizeCompetencia,
  type AccountOrigin,
  type CopyPreviousIncomeResponse,
  type Entry,
  type HouseholdMember,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { materializeRecurrencesForCompetencia } from "../services/recurrences.ts";

function buildMemberLabels(
  members: readonly HouseholdMember[],
): Record<string, string> {
  if (members.length <= 1) {
    return {};
  }

  const firstNames = members.map((member) => {
    const trimmed = member.displayName.trim();
    if (!trimmed) {
      return member.role === "owner" ? "Dono" : "Parceiro(a)";
    }
    return trimmed.split(/\s+/)[0] ?? trimmed;
  });

  const labels: Record<string, string> = {};
  for (const [i, member] of members.entries()) {
    const first = firstNames[i] ?? "Parceiro(a)";
    const hasCollision = firstNames.some(
      (candidate, j) => j !== i && candidate.toLowerCase() === first.toLowerCase(),
    );
    labels[member.userId] =
      hasCollision && member.displayName.trim()
        ? member.displayName.trim()
        : first;
  }
  return labels;
}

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

    const rawOwner = c.req.query("owner") ?? "all";
    const parsedOwner = monthOwnerScopeSchema.safeParse(rawOwner);
    if (!parsedOwner.success) {
      return c.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Filtro owner inválido. Use all, me ou partner.",
          },
        },
        400,
      );
    }

    const competencia = parsedMonth.data;
    const ownerScope = parsedOwner.data;
    const user = c.get("user");
    const storage = c.get("getStorage")();
    const now = c.get("now")();

    const onboarding = await ensureUserOnboarding(storage, user, { now });
    const household = await storage.getHouseholdForUser(user.id);
    const partner = household?.members.find((m) => m.userId !== user.id) ?? null;

    let targetUserIds: string[];
    if (partner) {
      if (ownerScope === "me") {
        targetUserIds = [user.id];
      } else if (ownerScope === "partner") {
        targetUserIds = [partner.userId];
      } else {
        targetUserIds = [user.id, partner.userId];
      }
    } else {
      targetUserIds = ownerScope === "partner" ? [] : [user.id];
    }

    const memberLabels = household ? buildMemberLabels(household.members) : {};
    const previousCompetencia = shiftCompetencia(competencia, -1);

    const [
      categories,
      cards,
      pluggyAccounts,
      entriesPerUser,
      prevEntriesPerUser,
    ] = await Promise.all([
      targetUserIds.length > 0
        ? storage.listCategoriesForUsers(targetUserIds)
        : Promise.resolve(onboarding.categories),
      storage.listCardsForUsers(targetUserIds),
      targetUserIds.length > 0
        ? storage.listPluggyAccountsForUsers(targetUserIds)
        : Promise.resolve([]),
      Promise.all(
        targetUserIds.map((uid) =>
          materializeRecurrencesForCompetencia(storage, uid, competencia, now),
        ),
      ),
      Promise.all(
        targetUserIds.map((uid) =>
          materializeRecurrencesForCompetencia(
            storage,
            uid,
            previousCompetencia,
            now,
          ),
        ),
      ),
    ]);

    const entries = entriesPerUser.flat();
    const previousMonthEntries = prevEntriesPerUser.flat();

    const accountOrigins: Record<string, AccountOrigin> = {};
    for (const acc of pluggyAccounts) {
      accountOrigins[acc.id] = {
        name: acc.name,
        type: acc.type,
        numberMask: acc.numberMask,
      };
    }

    const summary = summarizeCompetencia({
      competencia,
      entries,
      previousMonthEntries,
      categories,
      cards,
      ownerScope,
      memberLabels,
      accountOrigins,
      preferredOwnerUserId: user.id,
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
    const storage = c.get("getStorage")();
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
      (entry) => entry.kind === "income" && !entry.receivable,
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
      (entry) => entry.kind === "income" && !entry.receivable,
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
