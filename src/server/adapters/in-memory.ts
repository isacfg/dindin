import type {
  Card,
  Category,
  Competencia,
  Entry,
  Profile,
  Recurrence,
  RecurrenceException,
} from "../../shared/index.ts";
import type {
  AuthAdapter,
  AuthenticatedUser,
  StorageAdapter,
} from "./types.ts";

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

  reset(): void {
    this.profiles.clear();
    this.categories.clear();
    this.cards.clear();
    this.entries.clear();
    this.recurrences.clear();
    this.recurrenceExceptions.clear();
  }
}
