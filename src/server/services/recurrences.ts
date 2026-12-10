import {
  clampDayToCompetencia,
  type Competencia,
  type Entry,
} from "../../shared/index.ts";
import type { FixedExpense } from "../../shared/domain.ts";
import type { StorageAdapter } from "../adapters/types.ts";

/**
 * Materializa lançamentos mensais de todas as Recorrências ativas na Competência
 * informada, respeitando exceções ("skip" / "override") e evitando duplicatas.
 */
export async function materializeRecurrencesForCompetencia(
  storage: StorageAdapter,
  userId: string,
  competencia: Competencia,
  now: Date = new Date(),
): Promise<Entry[]> {
  const [recurrences, existingEntries, exceptions] = await Promise.all([
    storage.listRecurrences(userId),
    storage.listEntriesByCompetencia(userId, competencia),
    storage.listRecurrenceExceptions(userId, competencia),
  ]);

  const exceptionRecurrenceIds = new Set(
    exceptions
      .filter((exception) => exception.competencia === competencia)
      .map((exception) => exception.recurrenceId),
  );
  const materializedRecurrenceIds = new Set(
    existingEntries
      .filter(
        (entry) =>
          entry.recurrenceId !== null && entry.recurrenceMonth === competencia,
      )
      .map((entry) => entry.recurrenceId as string),
  );

  const resultById = new Map(existingEntries.map((entry) => [entry.id, entry]));

  for (const recurrence of recurrences) {
    const isActiveInCompetencia =
      recurrence.startMonth <= competencia &&
      (recurrence.endMonth === null || competencia <= recurrence.endMonth);

    if (!isActiveInCompetencia) {
      continue;
    }
    if (exceptionRecurrenceIds.has(recurrence.id)) {
      continue;
    }
    if (materializedRecurrenceIds.has(recurrence.id)) {
      continue;
    }

    const created = await storage.createEntry(
      userId,
      {
        kind: recurrence.kind,
        amountCents: recurrence.amountCents,
        occurredOn: clampDayToCompetencia(recurrence.dayOfMonth, competencia),
        competencia,
        description: recurrence.description,
        categoryId: recurrence.categoryId,
        cardId: recurrence.cardId,
        recurrenceId: recurrence.id,
        recurrenceMonth: competencia,
      },
      now,
    );

    materializedRecurrenceIds.add(recurrence.id);
    resultById.set(created.id, created);
  }

  return Array.from(resultById.values());
}

export async function listFixedExpenses(
  storage: StorageAdapter,
  userId: string,
  month: Competencia,
): Promise<FixedExpense[]> {
  const [recurrences, entries, exceptions] = await Promise.all([
    storage.listRecurrences(userId),
    storage.listEntriesByCompetencia(userId, month),
    storage.listRecurrenceExceptions(userId, month),
  ]);
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const byRecurrence = new Map(entries.filter(entry => entry.recurrenceMonth === month)
    .map(entry => [entry.recurrenceId, entry]));
  const byException = new Map(exceptions.map(exception => [exception.recurrenceId, exception]));
  const fixedExpenses: FixedExpense[] = [];
  for (const recurrence of recurrences) {
    if (recurrence.kind !== "expense") continue;
    const exception = byException.get(recurrence.id);
    if (exception?.action === "skip") continue;
    const entry = exception?.overrideEntryId
      ? byId.get(exception.overrideEntryId)
        ?? await storage.getEntryById(userId, exception.overrideEntryId)
      : byRecurrence.get(recurrence.id);
    const id = `${recurrence.id}:${month}`;
    if (entry) {
      if (!entry.isIgnored) fixedExpenses.push({
        id,
        description: entry.description,
        amountCents: entry.amountCents,
        dueOn: entry.occurredOn,
        categoryId: entry.categoryId,
        cardId: entry.cardId,
      });
    } else if (!exception && recurrence.startMonth <= month && (recurrence.endMonth === null || month <= recurrence.endMonth)) {
      fixedExpenses.push({
        id,
        description: recurrence.description,
        amountCents: recurrence.amountCents,
        dueOn: clampDayToCompetencia(recurrence.dayOfMonth, month),
        categoryId: recurrence.categoryId,
        cardId: recurrence.cardId,
      });
    }
  }
  return fixedExpenses;
}
