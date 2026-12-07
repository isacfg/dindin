import type {
  Card,
  Category,
  Competencia,
  CreateCategoryInput,
  CreateEntryInput,
  Entry,
  Profile,
  Recurrence,
  RecurrenceException,
  UpdateCategoryPatch,
  UpdateEntryStoragePatch,
} from "../../shared/index.ts";
import type {
  AuthAdapter,
  AuthenticatedUser,
  StorageAdapter,
} from "./types.ts";

function tallyByCategory(
  items: Iterable<{ userId: string; categoryId: string | null }>,
  userId: string,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    if (item.userId !== userId || !item.categoryId) {
      continue;
    }
    counts[item.categoryId] = (counts[item.categoryId] ?? 0) + 1;
  }
  return counts;
}

export class InMemoryAuthAdapter implements AuthAdapter {
  private readonly tokens = new Map<string, AuthenticatedUser>();

  registerToken(token: string, user: AuthenticatedUser): void {
    this.tokens.set(token, { ...user });
  }

  revokeToken(token: string): void {
    this.tokens.delete(token);
  }

  async verifyToken(token: string): Promise<AuthenticatedUser | null> {
    const user = this.tokens.get(token);
    return user ? { ...user } : null;
  }
}

export class InMemoryStorageAdapter implements StorageAdapter {
  readonly profiles = new Map<string, Profile>();
  readonly categories = new Map<string, Category>();
  readonly cards = new Map<string, Card>();
  readonly entries = new Map<string, Entry>();
  readonly recurrences = new Map<string, Recurrence>();
  readonly recurrenceExceptions = new Map<string, RecurrenceException>();

  async getProfile(userId: string): Promise<Profile | null> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile } : null;
  }

  async upsertProfile(profile: Profile): Promise<Profile> {
    const copy = { ...profile };
    this.profiles.set(profile.userId, copy);
    return { ...copy };
  }

  async listCategories(userId: string): Promise<Category[]> {
    return Array.from(this.categories.values())
      .filter((category) => category.userId === userId)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((category) => ({ ...category }));
  }

  async createCategories(
    userId: string,
    inputs: readonly CreateCategoryInput[],
    now: Date = new Date(),
  ): Promise<Category[]> {
    const existingNames = new Set(
      Array.from(this.categories.values())
        .filter((category) => category.userId === userId)
        .map((category) => category.name.trim().toLowerCase()),
    );

    const timestamp = now.toISOString();
    const created: Category[] = [];

    for (const input of inputs) {
      const normalized = input.name.trim().toLowerCase();
      if (existingNames.has(normalized)) {
        throw new Error(
          `Categoria "${input.name}" já existe para este usuário.`,
        );
      }
      existingNames.add(normalized);

      const category: Category = {
        id: crypto.randomUUID(),
        userId,
        name: input.name.trim(),
        icon: input.icon,
        flavor: input.flavor,
        isDefault: input.isDefault,
        sortOrder: input.sortOrder,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      this.categories.set(category.id, category);
      created.push({ ...category });
    }

    return created;
  }

  async countEntriesByCategory(userId: string): Promise<Record<string, number>> {
    return tallyByCategory(this.entries.values(), userId);
  }

  async countRecurrencesByCategory(
    userId: string,
  ): Promise<Record<string, number>> {
    return tallyByCategory(this.recurrences.values(), userId);
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    patch: UpdateCategoryPatch,
    now: Date = new Date(),
  ): Promise<Category | null> {
    const existing = this.categories.get(categoryId);
    if (!existing || existing.userId !== userId) {
      return null;
    }

    const nextName =
      patch.name !== undefined ? patch.name.trim() : existing.name;
    const normalized = nextName.toLowerCase();
    for (const candidate of this.categories.values()) {
      if (
        candidate.userId === userId &&
        candidate.id !== categoryId &&
        candidate.name.trim().toLowerCase() === normalized
      ) {
        throw new Error(
          `Categoria "${nextName}" já existe para este usuário.`,
        );
      }
    }

    const updated: Category = {
      ...existing,
      name: nextName,
      icon: patch.icon ?? existing.icon,
      flavor: patch.flavor ?? existing.flavor,
      updatedAt: now.toISOString(),
    };
    this.categories.set(categoryId, updated);
    return { ...updated };
  }

  async reassignAndDeleteCategory(
    userId: string,
    categoryId: string,
    targetCategoryId: string | null,
    now: Date = new Date(),
  ): Promise<{ deleted: boolean; movedEntriesCount: number }> {
    const existing = this.categories.get(categoryId);
    if (!existing || existing.userId !== userId) {
      return { deleted: false, movedEntriesCount: 0 };
    }

    const timestamp = now.toISOString();
    let movedEntriesCount = 0;

    for (const [id, entry] of this.entries.entries()) {
      if (entry.userId === userId && entry.categoryId === categoryId) {
        if (targetCategoryId === null) {
          throw new Error(
            "Não é possível excluir categoria com lançamentos vinculados sem reatribuição.",
          );
        }
        this.entries.set(id, {
          ...entry,
          categoryId: targetCategoryId,
          updatedAt: timestamp,
        });
        movedEntriesCount += 1;
      }
    }

    for (const [id, recurrence] of this.recurrences.entries()) {
      if (recurrence.userId === userId && recurrence.categoryId === categoryId) {
        if (targetCategoryId === null) {
          throw new Error(
            "Não é possível excluir categoria com recorrências vinculadas sem reatribuição.",
          );
        }
        this.recurrences.set(id, {
          ...recurrence,
          categoryId: targetCategoryId,
          updatedAt: timestamp,
        });
        movedEntriesCount += 1;
      }
    }

    this.categories.delete(categoryId);
    return { deleted: true, movedEntriesCount };
  }

  async listCards(userId: string): Promise<Card[]> {
    return Array.from(this.cards.values())
      .filter((card) => card.userId === userId)
      .map((card) => ({ ...card }));
  }

  async listEntriesByCompetencia(
    userId: string,
    competencia: Competencia,
  ): Promise<Entry[]> {
    return Array.from(this.entries.values())
      .filter(
        (entry) =>
          entry.userId === userId && entry.competencia === competencia,
      )
      .map((entry) => ({ ...entry }));
  }

  async createEntry(
    userId: string,
    input: CreateEntryInput,
    now: Date = new Date(),
  ): Promise<Entry> {
    const timestamp = now.toISOString();
    const entry: Entry = {
      id: crypto.randomUUID(),
      userId,
      kind: input.kind,
      amountCents: input.amountCents,
      occurredOn: input.occurredOn,
      competencia: input.competencia,
      description: input.description.trim(),
      categoryId: input.categoryId,
      cardId: input.cardId,
      recurrenceId: input.recurrenceId ?? null,
      recurrenceMonth: input.recurrenceMonth ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.entries.set(entry.id, entry);
    return { ...entry };
  }

  async getEntryById(userId: string, entryId: string): Promise<Entry | null> {
    const entry = this.entries.get(entryId);
    if (!entry || entry.userId !== userId) {
      return null;
    }
    return { ...entry };
  }

  async updateEntry(
    userId: string,
    entryId: string,
    patch: UpdateEntryStoragePatch,
    now: Date = new Date(),
  ): Promise<Entry | null> {
    const existing = this.entries.get(entryId);
    if (!existing || existing.userId !== userId) {
      return null;
    }

    const updated: Entry = {
      ...existing,
      ...(patch.amountCents !== undefined
        ? { amountCents: patch.amountCents }
        : {}),
      ...(patch.occurredOn !== undefined
        ? { occurredOn: patch.occurredOn }
        : {}),
      ...(patch.competencia !== undefined
        ? { competencia: patch.competencia }
        : {}),
      ...(patch.description !== undefined
        ? { description: patch.description.trim() }
        : {}),
      ...(patch.categoryId !== undefined
        ? { categoryId: patch.categoryId }
        : {}),
      ...(patch.cardId !== undefined ? { cardId: patch.cardId } : {}),
      updatedAt: now.toISOString(),
    };
    this.entries.set(entryId, updated);
    return { ...updated };
  }

  async deleteEntry(userId: string, entryId: string): Promise<boolean> {
    const existing = this.entries.get(entryId);
    if (!existing || existing.userId !== userId) {
      return false;
    }
    this.entries.delete(entryId);
    return true;
  }

  async listRecurrences(userId: string): Promise<Recurrence[]> {
    return Array.from(this.recurrences.values())
      .filter((recurrence) => recurrence.userId === userId)
      .map((recurrence) => ({ ...recurrence }));
  }

  async listRecurrenceExceptions(
    userId: string,
    competencia: Competencia,
  ): Promise<RecurrenceException[]> {
    return Array.from(this.recurrenceExceptions.values())
      .filter(
        (exception) =>
          exception.userId === userId && exception.competencia === competencia,
      )
      .map((exception) => ({ ...exception }));
  }

  seedCards(cards: readonly Card[]): void {
    for (const card of cards) {
      this.cards.set(card.id, { ...card });
    }
  }

  seedEntries(entries: readonly Entry[]): void {
    for (const entry of entries) {
      this.entries.set(entry.id, { ...entry });
    }
  }

  seedRecurrences(recurrences: readonly Recurrence[]): void {
    for (const recurrence of recurrences) {
      this.recurrences.set(recurrence.id, { ...recurrence });
    }
  }

  reset(): void {
    this.profiles.clear();
    this.categories.clear();
    this.cards.clear();
    this.entries.clear();
    this.recurrences.clear();
    this.recurrenceExceptions.clear();
  }
}
