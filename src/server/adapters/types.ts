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
  UpdateEntryStoragePatch,
} from "../../shared/index.ts";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName?: string;
}

export interface AuthAdapter {
  verifyToken(token: string): Promise<AuthenticatedUser | null>;
}

export interface StorageAdapter {
  getProfile(userId: string): Promise<Profile | null>;
  upsertProfile(profile: Profile): Promise<Profile>;
  listCategories(userId: string): Promise<Category[]>;
  createCategories(
    userId: string,
    categories: readonly CreateCategoryInput[],
    now?: Date,
  ): Promise<Category[]>;
  listCards(userId: string): Promise<Card[]>;
  listEntriesByCompetencia(
    userId: string,
    competencia: Competencia,
  ): Promise<Entry[]>;
  createEntry(
    userId: string,
    input: CreateEntryInput,
    now?: Date,
  ): Promise<Entry>;
  getEntryById(userId: string, entryId: string): Promise<Entry | null>;
  updateEntry(
    userId: string,
    entryId: string,
    patch: UpdateEntryStoragePatch,
    now?: Date,
  ): Promise<Entry | null>;
  deleteEntry(userId: string, entryId: string): Promise<boolean>;
  listRecurrences(userId: string): Promise<Recurrence[]>;
  listRecurrenceExceptions(
    userId: string,
    competencia: Competencia,
  ): Promise<RecurrenceException[]>;
}
