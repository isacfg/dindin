import {
  clampDayToCompetencia,
  type Competencia,
  type Entry,
} from "../../shared/index.ts";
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
