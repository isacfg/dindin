import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Card,
  CardColorId,
  Category,
  CategoryFlavorId,
  CategoryIconId,
  Competencia,
  CreateCardInput,
  CreateCategoryInput,
  CreateEntryInput,
  CreateRecurrenceInput,
  Entry,
  EntryKind,
  MascotFlavorId,
  Profile,
  Recurrence,
  RecurrenceException,
  RecurrenceExceptionAction,
  ThemeMode,
  UpdateCardPatch,
  UpdateCategoryPatch,
  UpdateEntryStoragePatch,
  UpdateRecurrencePatch,
  UpsertRecurrenceExceptionInput,
} from "../../shared/index.ts";
import type {
  AuthAdapter,
  AuthenticatedUser,
  StorageAdapter,
} from "./types.ts";

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

interface ProfileRow {
  user_id: string;
  display_name: string;
  theme: ThemeMode;
  mascot_flavor: MascotFlavorId;
  created_at: string;
  updated_at: string;
}

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  icon: CategoryIconId;
  flavor: CategoryFlavorId;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface CardRow {
  id: string;
  user_id: string;
  name: string;
  color: CardColorId;
  created_at: string;
  updated_at: string;
}

interface EntryRow {
  id: string;
  user_id: string;
  kind: EntryKind;
  amount_cents: number;
  occurred_on: string;
  competencia: Competencia;
  description: string;
  category_id: string | null;
  card_id: string | null;
  recurrence_id: string | null;
  recurrence_month: Competencia | null;
  created_at: string;
  updated_at: string;
}

interface RecurrenceRow {
  id: string;
  user_id: string;
  kind: EntryKind;
  amount_cents: number;
  description: string;
  category_id: string | null;
  card_id: string | null;
  day_of_month: number;
  start_month: Competencia;
  end_month: Competencia | null;
  created_at: string;
  updated_at: string;
}

interface RecurrenceExceptionRow {
  id: string;
  user_id: string;
  recurrence_id: string;
  competencia: Competencia;
  action: RecurrenceExceptionAction;
  override_entry_id: string | null;
  created_at: string;
}

function mapProfileRow(row: ProfileRow): Profile {
  return {
    userId: row.user_id,
    displayName: row.display_name,
    theme: row.theme,
    mascotFlavor: row.mascot_flavor,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    icon: row.icon,
    flavor: row.flavor,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCardRow(row: CardRow): Card {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapEntryRow(row: EntryRow): Entry {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    amountCents: row.amount_cents,
    occurredOn: row.occurred_on,
    competencia: row.competencia,
    description: row.description,
    categoryId: row.category_id,
    cardId: row.card_id,
    recurrenceId: row.recurrence_id,
    recurrenceMonth: row.recurrence_month,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecurrenceRow(row: RecurrenceRow): Recurrence {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    amountCents: row.amount_cents,
    description: row.description,
    categoryId: row.category_id,
    cardId: row.card_id,
    dayOfMonth: row.day_of_month,
    startMonth: row.start_month,
    endMonth: row.end_month,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRecurrenceExceptionRow(
  row: RecurrenceExceptionRow,
): RecurrenceException {
  return {
    id: row.id,
    userId: row.user_id,
    recurrenceId: row.recurrence_id,
    competencia: row.competencia,
    action: row.action,
    overrideEntryId: row.override_entry_id,
    createdAt: row.created_at,
  };
}

export class SupabaseAuthAdapter implements AuthAdapter {
  private readonly client: SupabaseClient;

  constructor(config: SupabaseConfig) {
    this.client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  async verifyToken(token: string): Promise<AuthenticatedUser | null> {
    if (!token) {
      return null;
    }

    const { data, error } = await this.client.auth.getUser(token);
    if (error || !data.user || !data.user.email) {
      return null;
    }

    const metadataName = data.user.user_metadata?.["full_name"] ??
      data.user.user_metadata?.["name"];

    return {
      id: data.user.id,
      email: data.user.email,
      displayName: typeof metadataName === "string" ? metadataName : undefined,
    };
  }
}

export class SupabaseStorageAdapter implements StorageAdapter {
  private readonly client: SupabaseClient;

  constructor(config: SupabaseConfig, accessToken?: string) {
    this.client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: accessToken
        ? {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          }
        : undefined,
    });
  }

  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle<ProfileRow>();

    if (error) {
      throw new Error(`Falha ao consultar perfil: ${error.message}`);
    }

    return data ? mapProfileRow(data) : null;
  }

  async upsertProfile(profile: Profile): Promise<Profile> {
    const { data, error } = await this.client
      .from("profiles")
      .upsert(
        {
          user_id: profile.userId,
          display_name: profile.displayName,
          theme: profile.theme,
          mascot_flavor: profile.mascotFlavor,
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single<ProfileRow>();

    if (error) {
      throw new Error(`Falha ao salvar perfil: ${error.message}`);
    }

    return mapProfileRow(data);
  }

  async listCategories(userId: string): Promise<Category[]> {
    const { data, error } = await this.client
      .from("categories")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true })
      .returns<CategoryRow[]>();

    if (error) {
      throw new Error(`Falha ao listar categorias: ${error.message}`);
    }

    return (data ?? []).map(mapCategoryRow);
  }

  async createCategories(
    userId: string,
    inputs: readonly CreateCategoryInput[],
  ): Promise<Category[]> {
    if (inputs.length === 0) {
      return [];
    }

    const rows = inputs.map((input) => ({
      user_id: userId,
      name: input.name.trim(),
      icon: input.icon,
      flavor: input.flavor,
      is_default: input.isDefault,
      sort_order: input.sortOrder,
    }));

    const { data, error } = await this.client
      .from("categories")
      .insert(rows)
      .select("*")
      .returns<CategoryRow[]>();

    if (error) {
      throw new Error(`Falha ao criar categorias: ${error.message}`);
    }

    return (data ?? [])
      .map(mapCategoryRow)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  private async countByCategoryTable(
    table: "entries" | "recurrences",
    userId: string,
  ): Promise<Record<string, number>> {
    const { data, error } = await this.client
      .from(table)
      .select("category_id")
      .eq("user_id", userId)
      .not("category_id", "is", null)
      .returns<Array<{ category_id: string | null }>>();

    if (error) {
      throw new Error(
        `Falha ao contar vínculos em ${table}: ${error.message}`,
      );
    }

    const counts: Record<string, number> = {};
    for (const row of data ?? []) {
      if (!row.category_id) continue;
      counts[row.category_id] = (counts[row.category_id] ?? 0) + 1;
    }
    return counts;
  }

  async countEntriesByCategory(userId: string): Promise<Record<string, number>> {
    return this.countByCategoryTable("entries", userId);
  }

  async countRecurrencesByCategory(
    userId: string,
  ): Promise<Record<string, number>> {
    return this.countByCategoryTable("recurrences", userId);
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    patch: UpdateCategoryPatch,
  ): Promise<Category | null> {
    const updatePayload: {
      name?: string;
      icon?: CategoryIconId;
      flavor?: CategoryFlavorId;
    } = {};

    if (patch.name !== undefined) {
      updatePayload.name = patch.name.trim();
    }
    if (patch.icon !== undefined) {
      updatePayload.icon = patch.icon;
    }
    if (patch.flavor !== undefined) {
      updatePayload.flavor = patch.flavor;
    }

    const { data, error } = await this.client
      .from("categories")
      .update(updatePayload)
      .eq("user_id", userId)
      .eq("id", categoryId)
      .select("*")
      .maybeSingle<CategoryRow>();

    if (error) {
      throw new Error(`Falha ao atualizar categoria: ${error.message}`);
    }

    return data ? mapCategoryRow(data) : null;
  }

  async reassignAndDeleteCategory(
    userId: string,
    categoryId: string,
    targetCategoryId: string | null,
  ): Promise<{ deleted: boolean; movedEntriesCount: number }> {
    let movedEntriesCount = 0;

    if (targetCategoryId !== null) {
      const { data: movedEntries, error: entriesError } = await this.client
        .from("entries")
        .update({ category_id: targetCategoryId })
        .eq("user_id", userId)
        .eq("category_id", categoryId)
        .select("id")
        .returns<Array<{ id: string }>>();

      if (entriesError) {
        throw new Error(
          `Falha ao reatribuir lançamentos: ${entriesError.message}`,
        );
      }
      movedEntriesCount += movedEntries?.length ?? 0;

      const { data: movedRecurrences, error: recurrencesError } =
        await this.client
          .from("recurrences")
          .update({ category_id: targetCategoryId })
          .eq("user_id", userId)
          .eq("category_id", categoryId)
          .select("id")
          .returns<Array<{ id: string }>>();

      if (recurrencesError) {
        throw new Error(
          `Falha ao reatribuir recorrências: ${recurrencesError.message}`,
        );
      }
      movedEntriesCount += movedRecurrences?.length ?? 0;
    }

    const { data: deletedRow, error: deleteError } = await this.client
      .from("categories")
      .delete()
      .eq("user_id", userId)
      .eq("id", categoryId)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (deleteError) {
      throw new Error(`Falha ao excluir categoria: ${deleteError.message}`);
    }

    return {
      deleted: Boolean(deletedRow),
      movedEntriesCount,
    };
  }

  async listCards(userId: string): Promise<Card[]> {
    const { data, error } = await this.client
      .from("cards")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true })
      .returns<CardRow[]>();

    if (error) {
      throw new Error(`Falha ao listar cartões: ${error.message}`);
    }

    return (data ?? []).map(mapCardRow);
  }

  async countEntriesByCard(userId: string): Promise<Record<string, number>> {
    const { data, error } = await this.client
      .from("entries")
      .select("card_id")
      .eq("user_id", userId)
      .not("card_id", "is", null)
      .returns<Array<{ card_id: string | null }>>();

    if (error) {
      throw new Error(`Falha ao contar gastos por cartão: ${error.message}`);
    }

    const counts: Record<string, number> = {};
    for (const row of data ?? []) {
      if (!row.card_id) continue;
      counts[row.card_id] = (counts[row.card_id] ?? 0) + 1;
    }
    return counts;
  }

  async createCard(userId: string, input: CreateCardInput): Promise<Card> {
    const { data, error } = await this.client
      .from("cards")
      .insert({
        user_id: userId,
        name: input.name.trim(),
        color: input.color,
      })
      .select("*")
      .single<CardRow>();

    if (error) {
      throw new Error(`Falha ao criar cartão: ${error.message}`);
    }

    return mapCardRow(data);
  }

  async updateCard(
    userId: string,
    cardId: string,
    patch: UpdateCardPatch,
  ): Promise<Card | null> {
    const updatePayload: {
      name?: string;
      color?: CardColorId;
    } = {};

    if (patch.name !== undefined) {
      updatePayload.name = patch.name.trim();
    }
    if (patch.color !== undefined) {
      updatePayload.color = patch.color;
    }

    const { data, error } = await this.client
      .from("cards")
      .update(updatePayload)
      .eq("user_id", userId)
      .eq("id", cardId)
      .select("*")
      .maybeSingle<CardRow>();

    if (error) {
      throw new Error(`Falha ao atualizar cartão: ${error.message}`);
    }

    return data ? mapCardRow(data) : null;
  }

  async unlinkAndDeleteCard(
    userId: string,
    cardId: string,
  ): Promise<{ deleted: boolean; unlinkedEntriesCount: number }> {
    let unlinkedEntriesCount = 0;

    const { data: unlinkedEntries, error: entriesError } = await this.client
      .from("entries")
      .update({ card_id: null })
      .eq("user_id", userId)
      .eq("card_id", cardId)
      .select("id")
      .returns<Array<{ id: string }>>();

    if (entriesError) {
      throw new Error(
        `Falha ao desvincular lançamentos do cartão: ${entriesError.message}`,
      );
    }
    unlinkedEntriesCount += unlinkedEntries?.length ?? 0;

    const { data: unlinkedRecurrences, error: recurrencesError } =
      await this.client
        .from("recurrences")
        .update({ card_id: null })
        .eq("user_id", userId)
        .eq("card_id", cardId)
        .select("id")
        .returns<Array<{ id: string }>>();

    if (recurrencesError) {
      throw new Error(
        `Falha ao desvincular recorrências do cartão: ${recurrencesError.message}`,
      );
    }
    unlinkedEntriesCount += unlinkedRecurrences?.length ?? 0;

    const { data: deletedRow, error: deleteError } = await this.client
      .from("cards")
      .delete()
      .eq("user_id", userId)
      .eq("id", cardId)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (deleteError) {
      throw new Error(`Falha ao excluir cartão: ${deleteError.message}`);
    }

    return {
      deleted: Boolean(deletedRow),
      unlinkedEntriesCount,
    };
  }

  async listEntriesByCompetencia(
    userId: string,
    competencia: Competencia,
  ): Promise<Entry[]> {
    const { data, error } = await this.client
      .from("entries")
      .select("*")
      .eq("user_id", userId)
      .eq("competencia", competencia)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<EntryRow[]>();

    if (error) {
      throw new Error(`Falha ao listar lançamentos: ${error.message}`);
    }

    return (data ?? []).map(mapEntryRow);
  }

  async createEntry(
    userId: string,
    input: CreateEntryInput,
  ): Promise<Entry> {
    const { data, error } = await this.client
      .from("entries")
      .insert({
        user_id: userId,
        kind: input.kind,
        amount_cents: input.amountCents,
        occurred_on: input.occurredOn,
        competencia: input.competencia,
        description: input.description.trim(),
        category_id: input.categoryId,
        card_id: input.cardId,
        recurrence_id: input.recurrenceId ?? null,
        recurrence_month: input.recurrenceMonth ?? null,
      })
      .select("*")
      .single<EntryRow>();

    if (error) {
      if (
        error.code === "23505" &&
        input.recurrenceId != null &&
        input.recurrenceMonth != null
      ) {
        const { data: existingRow, error: lookupError } = await this.client
          .from("entries")
          .select("*")
          .eq("user_id", userId)
          .eq("recurrence_id", input.recurrenceId)
          .eq("recurrence_month", input.recurrenceMonth)
          .maybeSingle<EntryRow>();
        if (lookupError) {
          throw new Error(
            `Falha ao consultar lançamento recorrente existente: ${lookupError.message}`,
          );
        }
        if (existingRow) {
          return mapEntryRow(existingRow);
        }
      }
      throw new Error(`Falha ao criar lançamento: ${error.message}`);
    }

    return mapEntryRow(data);
  }

  async getEntryById(userId: string, entryId: string): Promise<Entry | null> {
    const { data, error } = await this.client
      .from("entries")
      .select("*")
      .eq("id", entryId)
      .eq("user_id", userId)
      .maybeSingle<EntryRow>();

    if (error) {
      throw new Error(`Falha ao consultar lançamento: ${error.message}`);
    }

    return data ? mapEntryRow(data) : null;
  }

  async updateEntry(
    userId: string,
    entryId: string,
    patch: UpdateEntryStoragePatch,
  ): Promise<Entry | null> {
    const updatePayload: Record<string, unknown> = {};
    if (patch.amountCents !== undefined) {
      updatePayload["amount_cents"] = patch.amountCents;
    }
    if (patch.occurredOn !== undefined) {
      updatePayload["occurred_on"] = patch.occurredOn;
    }
    if (patch.competencia !== undefined) {
      updatePayload["competencia"] = patch.competencia;
    }
    if (patch.description !== undefined) {
      updatePayload["description"] = patch.description.trim();
    }
    if (patch.categoryId !== undefined) {
      updatePayload["category_id"] = patch.categoryId;
    }
    if (patch.cardId !== undefined) {
      updatePayload["card_id"] = patch.cardId;
    }
    if (patch.recurrenceId !== undefined) {
      updatePayload["recurrence_id"] = patch.recurrenceId;
    }
    if (patch.recurrenceMonth !== undefined) {
      updatePayload["recurrence_month"] = patch.recurrenceMonth;
    }

    const { data, error } = await this.client
      .from("entries")
      .update(updatePayload)
      .eq("id", entryId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle<EntryRow>();

    if (error) {
      throw new Error(`Falha ao atualizar lançamento: ${error.message}`);
    }

    return data ? mapEntryRow(data) : null;
  }

  async deleteEntry(userId: string, entryId: string): Promise<boolean> {
    const { data, error } = await this.client
      .from("entries")
      .delete()
      .eq("id", entryId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Falha ao excluir lançamento: ${error.message}`);
    }

    return data !== null;
  }

  async listRecurrences(userId: string): Promise<Recurrence[]> {
    const { data, error } = await this.client
      .from("recurrences")
      .select("*")
      .eq("user_id", userId)
      .returns<RecurrenceRow[]>();

    if (error) {
      throw new Error(`Falha ao listar recorrências: ${error.message}`);
    }

    return (data ?? []).map(mapRecurrenceRow);
  }

  async getRecurrenceById(
    userId: string,
    recurrenceId: string,
  ): Promise<Recurrence | null> {
    const { data, error } = await this.client
      .from("recurrences")
      .select("*")
      .eq("id", recurrenceId)
      .eq("user_id", userId)
      .maybeSingle<RecurrenceRow>();

    if (error) {
      throw new Error(`Falha ao consultar recorrência: ${error.message}`);
    }

    return data ? mapRecurrenceRow(data) : null;
  }

  async createRecurrence(
    userId: string,
    input: CreateRecurrenceInput,
  ): Promise<Recurrence> {
    const { data, error } = await this.client
      .from("recurrences")
      .insert({
        user_id: userId,
        kind: input.kind,
        amount_cents: input.amountCents,
        description: input.description.trim(),
        category_id: input.categoryId,
        card_id: input.cardId,
        day_of_month: input.dayOfMonth,
        start_month: input.startMonth,
        end_month: input.endMonth ?? null,
      })
      .select("*")
      .single<RecurrenceRow>();

    if (error) {
      throw new Error(`Falha ao criar recorrência: ${error.message}`);
    }

    return mapRecurrenceRow(data);
  }

  async updateRecurrence(
    userId: string,
    recurrenceId: string,
    patch: UpdateRecurrencePatch,
  ): Promise<Recurrence | null> {
    const updatePayload: Record<string, unknown> = {};
    if (patch.amountCents !== undefined) {
      updatePayload["amount_cents"] = patch.amountCents;
    }
    if (patch.description !== undefined) {
      updatePayload["description"] = patch.description.trim();
    }
    if (patch.categoryId !== undefined) {
      updatePayload["category_id"] = patch.categoryId;
    }
    if (patch.cardId !== undefined) {
      updatePayload["card_id"] = patch.cardId;
    }
    if (patch.dayOfMonth !== undefined) {
      updatePayload["day_of_month"] = patch.dayOfMonth;
    }
    if (patch.startMonth !== undefined) {
      updatePayload["start_month"] = patch.startMonth;
    }
    if (patch.endMonth !== undefined) {
      updatePayload["end_month"] = patch.endMonth;
    }

    const { data, error } = await this.client
      .from("recurrences")
      .update(updatePayload)
      .eq("id", recurrenceId)
      .eq("user_id", userId)
      .select("*")
      .maybeSingle<RecurrenceRow>();

    if (error) {
      throw new Error(`Falha ao atualizar recorrência: ${error.message}`);
    }

    return data ? mapRecurrenceRow(data) : null;
  }

  async deleteRecurrence(
    userId: string,
    recurrenceId: string,
  ): Promise<boolean> {
    const { data, error } = await this.client
      .from("recurrences")
      .delete()
      .eq("id", recurrenceId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle<{ id: string }>();

    if (error) {
      throw new Error(`Falha ao excluir recorrência: ${error.message}`);
    }

    return data !== null;
  }

  async listRecurrenceExceptions(
    userId: string,
    competencia: Competencia,
  ): Promise<RecurrenceException[]> {
    const { data, error } = await this.client
      .from("recurrence_exceptions")
      .select("*")
      .eq("user_id", userId)
      .eq("competencia", competencia)
      .returns<RecurrenceExceptionRow[]>();

    if (error) {
      throw new Error(`Falha ao listar exceções de recorrência: ${error.message}`);
    }

    return (data ?? []).map(mapRecurrenceExceptionRow);
  }

  async upsertRecurrenceException(
    userId: string,
    input: UpsertRecurrenceExceptionInput,
  ): Promise<RecurrenceException> {
    const { data, error } = await this.client
      .from("recurrence_exceptions")
      .upsert(
        {
          user_id: userId,
          recurrence_id: input.recurrenceId,
          competencia: input.competencia,
          action: input.action,
          override_entry_id: input.overrideEntryId,
        },
        { onConflict: "recurrence_id,competencia" },
      )
      .select("*")
      .single<RecurrenceExceptionRow>();

    if (error) {
      throw new Error(`Falha ao registrar exceção de recorrência: ${error.message}`);
    }

    return mapRecurrenceExceptionRow(data);
  }

  async deleteRecurrenceEntriesFromMonth(
    userId: string,
    recurrenceId: string,
    fromCompetencia: Competencia,
    excludeEntryId?: string,
  ): Promise<number> {
    let query = this.client
      .from("entries")
      .delete()
      .eq("user_id", userId)
      .eq("recurrence_id", recurrenceId)
      .gte("recurrence_month", fromCompetencia);

    if (excludeEntryId) {
      query = query.neq("id", excludeEntryId);
    }

    const { data, error } = await query
      .select("id")
      .returns<Array<{ id: string }>>();

    if (error) {
      throw new Error(
        `Falha ao remover lançamentos futuros da recorrência: ${error.message}`,
      );
    }

    return data?.length ?? 0;
  }

  async deleteRecurrenceExceptionsFromMonth(
    userId: string,
    recurrenceId: string,
    fromCompetencia: Competencia,
  ): Promise<number> {
    const { data, error } = await this.client
      .from("recurrence_exceptions")
      .delete()
      .eq("user_id", userId)
      .eq("recurrence_id", recurrenceId)
      .gte("competencia", fromCompetencia)
      .select("id")
      .returns<Array<{ id: string }>>();

    if (error) {
      throw new Error(
        `Falha ao remover exceções futuras da recorrência: ${error.message}`,
      );
    }

    return data?.length ?? 0;
  }
}
