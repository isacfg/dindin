import type {
  Card,
  Category,
  Competencia,
  CreateCardInput,
  CreateCategoryInput,
  CreateEntryInput,
  CreateRecurrenceInput,
  Entry,
  Household,
  Profile,
  Recurrence,
  RecurrenceException,
  UpdateCardPatch,
  UpdateCategoryPatch,
  UpdateEntryStoragePatch,
  UpdateRecurrencePatch,
  UpsertRecurrenceExceptionInput,
} from "../../shared/index.ts";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName?: string;
}

export interface AuthAdapter {
  verifyToken(token: string): Promise<AuthenticatedUser | null>;
}

export type JoinHouseholdResult =
  | { status: "joined"; household: Household }
  | { status: "not_found" | "full" | "already_member" };

export interface StorageAdapter {
  getProfile(userId: string): Promise<Profile | null>;
  upsertProfile(profile: Profile): Promise<Profile>;
  getHouseholdForUser(userId: string): Promise<Household | null>;
  createHousehold(
    userId: string,
    name: string,
    inviteCode: string,
    now?: Date,
  ): Promise<Household>;
  joinHouseholdByCode(
    userId: string,
    inviteCode: string,
    now?: Date,
  ): Promise<JoinHouseholdResult>;
  leaveHousehold(userId: string): Promise<boolean>;
  listCategories(userId: string): Promise<Category[]>;
  listCategoriesForUsers(userIds: readonly string[]): Promise<Category[]>;
  createCategories(
    userId: string,
    categories: readonly CreateCategoryInput[],
    now?: Date,
  ): Promise<Category[]>;
  countEntriesByCategory(userId: string): Promise<Record<string, number>>;
  countRecurrencesByCategory(userId: string): Promise<Record<string, number>>;
  updateCategory(
    userId: string,
    categoryId: string,
    patch: UpdateCategoryPatch,
    now?: Date,
  ): Promise<Category | null>;
  reassignAndDeleteCategory(
    userId: string,
    categoryId: string,
    targetCategoryId: string | null,
    now?: Date,
  ): Promise<{ deleted: boolean; movedEntriesCount: number }>;
  listCards(userId: string): Promise<Card[]>;
  listCardsForUsers(userIds: readonly string[]): Promise<Card[]>;
  countEntriesByCard(userId: string): Promise<Record<string, number>>;
  createCard(
    userId: string,
    input: CreateCardInput,
    now?: Date,
  ): Promise<Card>;
  updateCard(
    userId: string,
    cardId: string,
    patch: UpdateCardPatch,
    now?: Date,
  ): Promise<Card | null>;
  unlinkAndDeleteCard(
    userId: string,
    cardId: string,
    now?: Date,
  ): Promise<{ deleted: boolean; unlinkedEntriesCount: number }>;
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
  getEntryByIdForUsers(
    userIds: readonly string[],
    entryId: string,
  ): Promise<Entry | null>;
  updateEntry(
    userId: string,
    entryId: string,
    patch: UpdateEntryStoragePatch,
    now?: Date,
  ): Promise<Entry | null>;
  deleteEntry(userId: string, entryId: string): Promise<boolean>;
  listRecurrences(userId: string): Promise<Recurrence[]>;
  getRecurrenceById(
    userId: string,
    recurrenceId: string,
  ): Promise<Recurrence | null>;
  createRecurrence(
    userId: string,
    input: CreateRecurrenceInput,
    now?: Date,
  ): Promise<Recurrence>;
  updateRecurrence(
    userId: string,
    recurrenceId: string,
    patch: UpdateRecurrencePatch,
    now?: Date,
  ): Promise<Recurrence | null>;
  deleteRecurrence(userId: string, recurrenceId: string): Promise<boolean>;
  listRecurrenceExceptions(
    userId: string,
    competencia: Competencia,
  ): Promise<RecurrenceException[]>;
  upsertRecurrenceException(
    userId: string,
    input: UpsertRecurrenceExceptionInput,
    now?: Date,
  ): Promise<RecurrenceException>;
  deleteRecurrenceEntriesFromMonth(
    userId: string,
    recurrenceId: string,
    fromCompetencia: Competencia,
    excludeEntryId?: string,
  ): Promise<number>;
  deleteRecurrenceExceptionsFromMonth(
    userId: string,
    recurrenceId: string,
    fromCompetencia: Competencia,
  ): Promise<number>;
}
