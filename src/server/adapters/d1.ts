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
  Household,
  HouseholdRole,
  MascotFlavorId,
  PluggyAccount,
  PluggyAccountType,
  PluggyCategoryRule,
  PluggyConnectionRecord,
  PluggyConnectionStatus,
  Profile,
  Recurrence,
  RecurrenceException,
  RecurrenceExceptionAction,
  Reserve,
  ReserveInvestmentType,
  ThemeMode,
  UpdateCardPatch,
  UpdateCategoryPatch,
  UpdateEntryStoragePatch,
  UpdateRecurrencePatch,
  UpsertRecurrenceExceptionInput,
} from "../../shared/index.ts";
import type {
  CreatePluggyConnectionStorageInput,
  CreateReserveStorageInput,
  JoinHouseholdResult,
  StorageAdapter,
  UpdatePluggyAccountStoragePatch,
  UpdatePluggyConnectionStoragePatch,
  UpdateReserveStoragePatch,
  UpsertPluggyAccountStorageInput,
  UpsertPluggyReserveStorageInput,
} from "./types.ts";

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
  is_default: number;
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
  payable: string | null;
  receivable: string | null;
  id: string;
  user_id: string;
  kind: EntryKind;
  amount_cents: number;
  occurred_on: string;
  competencia: Competencia;
  description: string;
  original_description?: string | null;
  category_id: string | null;
  card_id: string | null;
  recurrence_id: string | null;
  recurrence_month: Competencia | null;
  external_source?: string | null;
  external_id?: string | null;
  is_ignored?: number;
  ignore_reason?: string | null;
  manual_override?: number;
  pluggy_account_id?: string | null;
  pluggy_bill_id?: string | null;
  created_at: string;
  updated_at: string;
}

interface PluggyConnectionRow {
  id: string;
  user_id: string;
  pluggy_item_id: string;
  label: string;
  institution_name: string;
  pluggy_client_id: string;
  encrypted_client_secret: string;
  secret_iv: string;
  status: PluggyConnectionStatus;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

interface PluggyAccountRow {
  id: string;
  user_id: string;
  connection_id: string;
  pluggy_account_id: string;
  type: PluggyAccountType;
  subtype: string;
  name: string;
  number_mask: string;
  balance_cents: number;
  currency_code: string;
  card_id: string | null;
  sync_enabled: number;
  created_at: string;
  updated_at: string;
}

interface PluggyCategoryRuleRow {
  id: string;
  user_id: string;
  match_pattern: string;
  category_id: string | null;
  custom_description?: string | null;
  created_at: string;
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
    isDefault: Boolean(row.is_default),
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
    ...(row.receivable ? { receivable: JSON.parse(row.receivable) as Entry["receivable"] } : {}),
    ...(row.payable ? { payable: JSON.parse(row.payable) as Entry["payable"] } : {}),
    occurredOn: row.occurred_on,
    competencia: row.competencia,
    description: row.description,
    ...(row.original_description !== undefined
      ? { originalDescription: row.original_description }
      : {}),
    categoryId: row.category_id,
    cardId: row.card_id,
    recurrenceId: row.recurrence_id,
    recurrenceMonth: row.recurrence_month,
    ...(row.external_source !== undefined
      ? { externalSource: row.external_source }
      : {}),
    ...(row.external_id !== undefined ? { externalId: row.external_id } : {}),
    ...(row.is_ignored !== undefined ? { isIgnored: Boolean(row.is_ignored) } : {}),
    ...(row.ignore_reason !== undefined
      ? { ignoreReason: row.ignore_reason }
      : {}),
    ...(row.manual_override !== undefined
      ? { manualOverride: Boolean(row.manual_override) }
      : {}),
    ...(row.pluggy_account_id !== undefined
      ? { pluggyAccountId: row.pluggy_account_id }
      : {}),
    ...(row.pluggy_bill_id !== undefined
      ? { pluggyBillId: row.pluggy_bill_id }
      : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPluggyConnectionRow(
  row: PluggyConnectionRow,
): PluggyConnectionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    pluggyItemId: row.pluggy_item_id,
    label: row.label,
    institutionName: row.institution_name,
    pluggyClientId: row.pluggy_client_id,
    encryptedClientSecret: row.encrypted_client_secret,
    secretIv: row.secret_iv,
    status: row.status,
    lastSyncedAt: row.last_synced_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPluggyAccountRow(row: PluggyAccountRow): PluggyAccount {
  return {
    id: row.id,
    userId: row.user_id,
    connectionId: row.connection_id,
    pluggyAccountId: row.pluggy_account_id,
    type: row.type,
    subtype: row.subtype,
    name: row.name,
    numberMask: row.number_mask,
    balanceCents: row.balance_cents,
    currencyCode: row.currency_code,
    cardId: row.card_id,
    syncEnabled: Boolean(row.sync_enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPluggyCategoryRuleRow(
  row: PluggyCategoryRuleRow,
): PluggyCategoryRule {
  return {
    id: row.id,
    userId: row.user_id,
    matchPattern: row.match_pattern,
    categoryId: row.category_id,
    ...(row.custom_description !== undefined
      ? { customDescription: row.custom_description }
      : {}),
    createdAt: row.created_at,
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

interface ReserveRow {
  id: string;
  user_id: string;
  connection_id: string | null;
  external_source: "pluggy" | null;
  external_id: string | null;
  name: string;
  custom_name: string | null;
  institution_name: string;
  investment_type: ReserveInvestmentType;
  investment_subtype: string;
  rate_label: string;
  balance_cents: number;
  goal_cents: number | null;
  flavor: CategoryFlavorId;
  is_hidden: number;
  synced_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapReserveRow(row: ReserveRow): Reserve {
  return {
    id: row.id,
    userId: row.user_id,
    connectionId: row.connection_id,
    externalSource: row.external_source,
    externalId: row.external_id,
    name: row.name,
    customName: row.custom_name,
    institutionName: row.institution_name,
    investmentType: row.investment_type,
    investmentSubtype: row.investment_subtype,
    rateLabel: row.rate_label,
    balanceCents: row.balance_cents,
    goalCents: row.goal_cents,
    flavor: row.flavor,
    isHidden: Boolean(row.is_hidden),
    syncedAt: row.synced_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

type Table = "profiles" | "categories" | "cards" | "entries" | "recurrences" |
  "recurrence_exceptions" | "pluggy_connections" | "pluggy_accounts" |
  "pluggy_category_rules" | "reserves";
type BindValue = string | number | null;
type Fields = Record<string, BindValue | undefined>;
type Mapped<Row, Entity> = (row: Row) => Entity;

const entryOrder = "occurred_on desc, created_at desc, id";

function entryFields(input: CreateEntryInput | UpdateEntryStoragePatch): Fields {
  return {
    amount_cents: input.amountCents,
    occurred_on: input.occurredOn,
    competencia: input.competencia,
    description: input.description?.trim(),
    receivable: input.receivable === undefined ? undefined : JSON.stringify(input.receivable),
    payable: input.payable == null ? input.payable : JSON.stringify(input.payable),
    original_description: input.originalDescription,
    category_id: input.categoryId,
    card_id: input.cardId,
    recurrence_id: input.recurrenceId,
    recurrence_month: input.recurrenceMonth,
    is_ignored: input.isIgnored === undefined ? undefined : Number(input.isIgnored),
    ignore_reason: input.ignoreReason,
    manual_override: input.manualOverride === undefined ? undefined : Number(input.manualOverride),
    pluggy_account_id: input.pluggyAccountId,
    pluggy_bill_id: input.pluggyBillId,
  };
}

function recurrenceFields(input: CreateRecurrenceInput | UpdateRecurrencePatch): Fields {
  return {
    amount_cents: input.amountCents,
    description: input.description?.trim(),
    category_id: input.categoryId,
    card_id: input.cardId,
    day_of_month: input.dayOfMonth,
    end_month: input.endMonth,
  };
}

function connectionFields(input: UpdatePluggyConnectionStoragePatch): Fields {
  return {
    label: input.label?.trim(),
    institution_name: input.institutionName?.trim(),
    pluggy_client_id: input.pluggyClientId?.trim(),
    encrypted_client_secret: input.encryptedClientSecret,
    secret_iv: input.secretIv,
    status: input.status,
    last_synced_at: input.lastSyncedAt,
    last_error: input.lastError,
  };
}

export class D1StorageAdapter implements StorageAdapter {
  constructor(
    private readonly db: D1Database,
    private readonly actor: { userId: string } | { system: true },
  ) {}

  // Membership is checked in each SQL statement, including writes, so leaving
  // a household also invalidates access for requests already in progress.
  private scope(table: Table, action: "read" | "insert" | "update" | "delete", column = "user_id") {
    if ("system" in this.actor) return { clause: "1", args: [] };
    const userId = this.actor.userId;
    const shared = action === "read" ? table !== "pluggy_connections"
      : table === "entries" || table === "recurrences" || table === "recurrence_exceptions" ||
        table === "pluggy_category_rules" || (table === "reserves" && action === "update");
    if (!shared) return { clause: `${column} = ?`, args: [userId] };
    return {
      clause: `(${column} = ? or ${column} in (
        select partner.user_id from household_members self
        join household_members partner on partner.household_id = self.household_id
        where self.user_id = ?
      ))`,
      args: [userId, userId],
    };
  }

  private select(table: Table, where: string, args: readonly BindValue[], suffix = "", suffixArgs: readonly BindValue[] = []) {
    const scope = this.scope(table, "read");
    return this.db.prepare(`select * from ${table} where (${where}) and ${scope.clause} ${suffix}`)
      .bind(...args, ...scope.args, ...suffixArgs);
  }

  private async many<Row, Entity>(
    table: Table, where: string, args: readonly BindValue[], map: Mapped<Row, Entity>, suffix?: string,
  ) {
    const { results } = await this.select(table, where, args, suffix).all<Row>();
    return results.map(map);
  }

  private async one<Row, Entity>(
    table: Table, where: string, args: readonly BindValue[], map: Mapped<Row, Entity>,
  ) {
    const result = await this.select(table, where, args, "limit 1").first<Row>();
    return result ? map(result) : null;
  }

  private insert(table: Table, userId: string, fields: Fields, conflict = "") {
    const entries = Object.entries(fields).filter((entry): entry is [string, BindValue] => entry[1] !== undefined);
    const scope = this.scope(table, "insert");
    return this.db.prepare(
      `insert into ${table} (user_id, ${entries.map(([key]) => key).join(", ")})
       select user_id, ${entries.map(() => "?").join(", ")} from (select ? as user_id)
       where ${scope.clause} ${conflict} returning *`,
    ).bind(...entries.map(([, value]) => value), userId, ...scope.args);
  }

  private async inserted<Row, Entity>(statement: D1PreparedStatement, map: Mapped<Row, Entity>) {
    const row = await statement.first<Row>();
    if (!row) throw new Error("Não foi possível gravar os dados para esta conta.");
    return map(row);
  }

  private update(table: Table, where: string, args: readonly BindValue[], fields: Fields) {
    const entries = Object.entries(fields).filter((entry): entry is [string, BindValue] => entry[1] !== undefined);
    const scope = this.scope(table, "update");
    return this.db.prepare(
      `update ${table} set ${entries.map(([key]) => `${key} = ?`).join(", ")}
       where (${where}) and ${scope.clause} returning *`,
    ).bind(...entries.map(([, value]) => value), ...args, ...scope.args);
  }

  private async updateById<Row, Entity>(
    table: Table, userId: string, id: string, fields: Fields, map: Mapped<Row, Entity>,
  ) {
    const row = await this.update(table, "user_id = ? and id = ?", [userId, id], fields).first<Row>();
    return row ? map(row) : null;
  }

  private remove(table: Table, where: string, args: readonly BindValue[]) {
    const scope = this.scope(table, "delete");
    return this.db.prepare(`delete from ${table} where (${where}) and ${scope.clause}`).bind(...args, ...scope.args);
  }

  private async deleteById(table: Table, userId: string, id: string) {
    const { meta } = await this.remove(table, "user_id = ? and id = ?", [userId, id]).run();
    return meta.changes > 0;
  }

  private async batch<Row>(statements: D1PreparedStatement[]) {
    const rows: Row[] = [];
    for (let offset = 0; offset < statements.length; offset += 100) {
      const results = await this.db.batch<Row>(statements.slice(offset, offset + 100));
      for (const result of results) rows.push(...result.results);
    }
    return rows;
  }

  getProfile(userId: string) {
    return this.one("profiles", "user_id = ?", [userId], mapProfileRow);
  }

  upsertProfile(profile: Profile) {
    return this.inserted(this.insert("profiles", profile.userId, {
      display_name: profile.displayName, theme: profile.theme, mascot_flavor: profile.mascotFlavor,
      created_at: profile.createdAt, updated_at: profile.updatedAt,
    }, `on conflict(user_id) do update set
      display_name = excluded.display_name, theme = excluded.theme,
      mascot_flavor = excluded.mascot_flavor, updated_at = excluded.updated_at`), mapProfileRow);
  }

  async getHouseholdForUser(userId: string): Promise<Household | null> {
    if ("userId" in this.actor && this.actor.userId !== userId) return null;
    const { results } = await this.db.prepare(
      `select h.id, h.name, h.invite_code, h.created_at, member.user_id, member.role, member.joined_at,
              coalesce(p.display_name, '') as display_name, coalesce(p.mascot_flavor, 'limao') as mascot_flavor
       from household_members self
       join households h on h.id = self.household_id
       join household_members member on member.household_id = h.id
       left join profiles p on p.user_id = member.user_id
       where self.user_id = ? order by member.role = 'owner' desc, member.joined_at`,
    ).bind(userId).all<{
      id: string; name: string; invite_code: string; created_at: string; user_id: string;
      role: HouseholdRole; joined_at: string; display_name: string; mascot_flavor: MascotFlavorId;
    }>();
    const household = results[0];
    if (!household) return null;
    return {
      id: household.id, name: household.name, inviteCode: household.invite_code, createdAt: household.created_at,
      members: results.map(row => ({
        userId: row.user_id, displayName: row.display_name, role: row.role,
        joinedAt: row.joined_at, mascotFlavor: row.mascot_flavor,
      })),
    };
  }

  async createHousehold(userId: string, name: string, inviteCode: string, now = new Date()) {
    if ("userId" in this.actor && this.actor.userId !== userId) throw new Error("Acesso restrito.");
    const id = crypto.randomUUID();
    const timestamp = now.toISOString();
    try {
      await this.db.batch([
        this.db.prepare("insert into households (id, name, invite_code, created_by, created_at) values (?, ?, ?, ?, ?)")
          .bind(id, name.trim(), inviteCode, userId, timestamp),
        this.db.prepare("insert into household_members (household_id, user_id, role, joined_at) values (?, ?, 'owner', ?)")
          .bind(id, userId, timestamp),
      ]);
    } catch (error) {
      const message = String(error);
      if (message.includes("UNIQUE constraint failed: household_members.user_id")) throw new Error("ALREADY_IN_HOUSEHOLD");
      if (message.includes("UNIQUE constraint failed: households.invite_code")) throw new Error("INVITE_CODE_CONFLICT");
      throw error;
    }
    const household = await this.getHouseholdForUser(userId);
    if (!household) throw new Error("Não foi possível consultar o espaço do casal.");
    return household;
  }

  async joinHouseholdByCode(userId: string, inviteCode: string, now = new Date()): Promise<JoinHouseholdResult> {
    if ("userId" in this.actor && this.actor.userId !== userId) return { status: "not_found" };
    if (await this.getHouseholdForUser(userId)) return { status: "already_member" };
    try {
      const row = await this.db.prepare(
        `insert into household_members (household_id, user_id, role, joined_at)
         select id, ?, 'member', ? from households where invite_code = ?
         returning household_id`,
      ).bind(userId, now.toISOString(), inviteCode.trim().toUpperCase()).first();
      if (!row) return { status: "not_found" };
    } catch (error) {
      if (await this.getHouseholdForUser(userId)) return { status: "already_member" };
      if (String(error).includes("HOUSEHOLD_FULL")) return { status: "full" };
      throw error;
    }
    const household = await this.getHouseholdForUser(userId);
    return household ? { status: "joined", household } : { status: "not_found" };
  }

  async leaveHousehold(userId: string) {
    if ("userId" in this.actor && this.actor.userId !== userId) return false;
    const { meta } = await this.db.prepare("delete from household_members where user_id = ?").bind(userId).run();
    return meta.changes > 0;
  }

  listCategories(userId: string) {
    return this.listCategoriesForUsers([userId]);
  }

  listCategoriesForUsers(userIds: readonly string[]) {
    return this.many("categories", "user_id in (select value from json_each(?))", [JSON.stringify(userIds)],
      mapCategoryRow, "order by sort_order, created_at");
  }

  async createCategories(userId: string, categories: readonly CreateCategoryInput[], now = new Date()) {
    const timestamp = now.toISOString();
    const defaults = categories.length > 0 && categories.every(input => input.isDefault);
    const rows = await this.batch<CategoryRow>(categories.map(input => this.insert("categories", userId, {
      id: crypto.randomUUID(), name: input.name.trim(), name_key: input.name.trim().toLowerCase(),
      icon: input.icon, flavor: input.flavor, is_default: Number(input.isDefault),
      sort_order: input.sortOrder, created_at: timestamp, updated_at: timestamp,
    }, defaults ? "on conflict(user_id, name_key) do nothing" : "")));
    if (defaults && rows.length !== categories.length) return this.listCategories(userId);
    if (rows.length !== categories.length) throw new Error("Não foi possível criar categorias para esta conta.");
    return rows.map(mapCategoryRow).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  private async countBy(table: "entries" | "recurrences", column: "category_id" | "card_id", userId: string) {
    const scope = this.scope(table, "read");
    const { results } = await this.db.prepare(
      `select ${column} as id, count(*) as count from ${table}
       where user_id = ? and ${column} is not null and ${scope.clause} group by ${column}`,
    ).bind(userId, ...scope.args).all<{ id: string; count: number }>();
    return Object.fromEntries(results.map(row => [row.id, row.count]));
  }

  countEntriesByCategory(userId: string) { return this.countBy("entries", "category_id", userId); }
  countRecurrencesByCategory(userId: string) { return this.countBy("recurrences", "category_id", userId); }
  countEntriesByCard(userId: string) { return this.countBy("entries", "card_id", userId); }

  updateCategory(userId: string, categoryId: string, patch: UpdateCategoryPatch, now = new Date()) {
    return this.updateById("categories", userId, categoryId, {
      name: patch.name?.trim(), name_key: patch.name?.trim().toLowerCase(), icon: patch.icon,
      flavor: patch.flavor, updated_at: now.toISOString(),
    }, mapCategoryRow);
  }

  async reassignAndDeleteCategory(userId: string, categoryId: string, targetCategoryId: string | null, now = new Date()) {
    if ("userId" in this.actor && this.actor.userId !== userId) return { deleted: false, movedEntriesCount: 0 };
    const deletion = this.remove("categories", "user_id = ? and id = ?", [userId, categoryId]);
    if (!targetCategoryId) {
      const { meta } = await deletion.run();
      return { deleted: meta.changes > 0, movedEntriesCount: 0 };
    }
    const where = `user_id = ? and category_id = ?
      and exists (select 1 from categories where id = ? and user_id = ?)
      and exists (select 1 from categories where id = ? and user_id = ?)`;
    const args = [userId, categoryId, categoryId, userId, targetCategoryId, userId];
    const fields = { category_id: targetCategoryId, updated_at: now.toISOString() };
    const [entries, recurrences, category] = await this.db.batch([
      this.update("entries", where, args, fields),
      this.update("recurrences", where, args, fields),
      this.remove("categories", "user_id = ? and id = ? and exists (select 1 from categories where id = ? and user_id = ?)",
        [userId, categoryId, targetCategoryId, userId]),
    ]);
    return {
      deleted: (category?.meta.changes ?? 0) > 0,
      movedEntriesCount: (entries?.meta.changes ?? 0) + (recurrences?.meta.changes ?? 0),
    };
  }

  listCards(userId: string) { return this.listCardsForUsers([userId]); }

  listCardsForUsers(userIds: readonly string[]) {
    return this.many("cards", "user_id in (select value from json_each(?))", [JSON.stringify(userIds)], mapCardRow, "order by name");
  }

  createCard(userId: string, input: CreateCardInput, now = new Date()) {
    return this.inserted(this.insert("cards", userId, {
      id: crypto.randomUUID(), name: input.name.trim(), name_key: input.name.trim().toLowerCase(),
      color: input.color, created_at: now.toISOString(), updated_at: now.toISOString(),
    }), mapCardRow);
  }

  updateCard(userId: string, cardId: string, patch: UpdateCardPatch, now = new Date()) {
    return this.updateById("cards", userId, cardId, {
      name: patch.name?.trim(), name_key: patch.name?.trim().toLowerCase(), color: patch.color, updated_at: now.toISOString(),
    }, mapCardRow);
  }

  async unlinkAndDeleteCard(userId: string, cardId: string, now = new Date()) {
    if ("userId" in this.actor && this.actor.userId !== userId) return { deleted: false, unlinkedEntriesCount: 0 };
    const where = "user_id = ? and card_id = ? and exists (select 1 from cards where id = ? and user_id = ?)";
    const args = [userId, cardId, cardId, userId];
    const fields = { card_id: null, updated_at: now.toISOString() };
    const [entries, recurrences, card] = await this.db.batch([
      this.update("entries", where, args, fields),
      this.update("recurrences", where, args, fields),
      this.remove("cards", "user_id = ? and id = ?", [userId, cardId]),
    ]);
    return {
      deleted: (card?.meta.changes ?? 0) > 0,
      unlinkedEntriesCount: (entries?.meta.changes ?? 0) + (recurrences?.meta.changes ?? 0),
    };
  }

  async listEntryMonths(userId: string) {
    const scope = this.scope("entries", "read");
    const { results } = await this.db.prepare(
      `select distinct competencia from entries where user_id = ? and ${scope.clause} order by competencia desc`,
    ).bind(userId, ...scope.args).all<{ competencia: Competencia }>();
    return results.map(row => row.competencia);
  }

  listEntriesByCompetencia(userId: string, competencia: Competencia) {
    return this.many("entries", "user_id = ? and competencia = ?", [userId, competencia], mapEntryRow, `order by ${entryOrder}`);
  }

  listEntriesByDateRange(userIds: readonly string[], fromIso: string, toIso: string) {
    return this.many("entries", "user_id in (select value from json_each(?)) and occurred_on between ? and ?",
      [JSON.stringify(userIds), fromIso.slice(0, 10), toIso.slice(0, 10)], mapEntryRow, `order by ${entryOrder}`);
  }

  findEntryByExternalId(userId: string, externalSource: string, externalId: string) {
    return this.one("entries", "user_id = ? and external_source = ? and external_id = ?",
      [userId, externalSource, externalId], mapEntryRow);
  }

  listEntriesByExternalIds(userId: string, externalSource: string, externalIds: readonly string[]) {
    return this.many("entries", "user_id = ? and external_source = ? and external_id in (select value from json_each(?))",
      [userId, externalSource, JSON.stringify(externalIds)], mapEntryRow);
  }

  listEntriesByExternalSource(userId: string, externalSource: string) {
    return this.many("entries", "user_id = ? and external_source = ?", [userId, externalSource],
      mapEntryRow, `order by ${entryOrder}`);
  }

  listReceivables(userId: string) {
    return this.many("entries", "user_id = ? and receivable is not null", [userId], mapEntryRow, "order by id");
  }

  listPayables(userId: string) {
    return this.many("entries", "user_id = ? and payable is not null", [userId], mapEntryRow, "order by id");
  }

  private insertEntry(userId: string, input: CreateEntryInput, timestamp: string) {
    return this.insert("entries", userId, {
      ...entryFields(input), id: crypto.randomUUID(), kind: input.kind, external_source: input.externalSource,
      external_id: input.externalId, created_at: timestamp, updated_at: timestamp,
    }, "on conflict(recurrence_id, recurrence_month) do nothing on conflict(user_id, external_source, external_id) do nothing");
  }

  private entryConflict(userId: string, input: CreateEntryInput) {
    const recurrenceId = input.recurrenceId ?? null;
    const recurrenceMonth = input.recurrenceMonth ?? null;
    // Prefer the recurrent entry when both unique keys match different rows.
    return this.select("entries", `user_id = ? and (
      (recurrence_id = ? and recurrence_month = ?) or (external_source = ? and external_id = ?)
    )`, [
      userId, recurrenceId, recurrenceMonth, input.externalSource ?? null, input.externalId ?? null,
    ], "order by case when recurrence_id = ? and recurrence_month = ? then 0 else 1 end limit 1", [recurrenceId, recurrenceMonth]);
  }

  async createEntry(userId: string, input: CreateEntryInput, now = new Date()) {
    const row = await this.insertEntry(userId, input, now.toISOString()).first<EntryRow>();
    if (row) return mapEntryRow(row);
    return this.inserted(this.entryConflict(userId, input), mapEntryRow);
  }

  async createEntriesBulk(userId: string, inputs: readonly CreateEntryInput[], now = new Date()) {
    const timestamp = now.toISOString();
    const entries: Entry[] = [];
    for (let offset = 0; offset < inputs.length; offset += 100) {
      const chunk = inputs.slice(offset, offset + 100);
      const insertions = await this.db.batch<EntryRow>(chunk.map(input => this.insertEntry(userId, input, timestamp)));
      const rows = insertions.map(result => result.results[0]);
      const conflicts = chunk.flatMap((input, index) => rows[index] ? [] : [{ input, index }]);
      if (conflicts.length) {
        const existing = await this.db.batch<EntryRow>(conflicts.map(({ input }) => this.entryConflict(userId, input)));
        for (const [index, conflict] of conflicts.entries()) {
          rows[conflict.index] = existing[index]?.results[0];
        }
      }
      for (const row of rows) {
        if (!row) throw new Error("Não foi possível criar o lançamento para esta conta.");
        entries.push(mapEntryRow(row));
      }
    }
    return entries;
  }

  getEntryById(userId: string, entryId: string) {
    return this.getEntryByIdForUsers([userId], entryId);
  }

  getEntryByIdForUsers(userIds: readonly string[], entryId: string) {
    return this.one("entries", "user_id in (select value from json_each(?)) and id = ?",
      [JSON.stringify(userIds), entryId], mapEntryRow);
  }

  updateEntry(userId: string, entryId: string, patch: UpdateEntryStoragePatch, now = new Date()) {
    return this.updateById("entries", userId, entryId, {
      ...entryFields(patch), updated_at: now.toISOString(),
    }, mapEntryRow);
  }

  async updateEntriesBulk(userId: string, updates: ReadonlyArray<{ existing: Entry; patch: UpdateEntryStoragePatch }>, now = new Date()) {
    const timestamp = now.toISOString();
    const statements = updates.filter(({ existing }) => existing.userId === userId)
      .map(({ existing, patch }) => this.update("entries", "user_id = ? and id = ?", [userId, existing.id],
        { ...entryFields(patch), updated_at: timestamp }));
    return (await this.batch<EntryRow>(statements)).map(mapEntryRow);
  }

  async markEntriesIgnoredBulk(userId: string, entryIds: readonly string[], ignoreReason: string, now = new Date()) {
    const { meta } = await this.update("entries", "user_id = ? and id in (select value from json_each(?))",
      [userId, JSON.stringify(entryIds)], {
        is_ignored: 1, ignore_reason: ignoreReason, updated_at: now.toISOString(),
      }).run();
    return meta.changes;
  }

  deleteEntry(userId: string, entryId: string) { return this.deleteById("entries", userId, entryId); }

  listRecurrences(userId: string) { return this.many("recurrences", "user_id = ?", [userId], mapRecurrenceRow); }

  getRecurrenceById(userId: string, recurrenceId: string) {
    return this.one("recurrences", "user_id = ? and id = ?", [userId, recurrenceId], mapRecurrenceRow);
  }

  createRecurrence(userId: string, input: CreateRecurrenceInput, now = new Date()) {
    return this.inserted(this.insert("recurrences", userId, {
      ...recurrenceFields(input), id: crypto.randomUUID(), kind: input.kind, start_month: input.startMonth,
      created_at: now.toISOString(), updated_at: now.toISOString(),
    }), mapRecurrenceRow);
  }

  updateRecurrence(userId: string, recurrenceId: string, patch: UpdateRecurrencePatch, now = new Date()) {
    return this.updateById("recurrences", userId, recurrenceId, {
      ...recurrenceFields(patch), start_month: patch.startMonth, updated_at: now.toISOString(),
    }, mapRecurrenceRow);
  }

  deleteRecurrence(userId: string, recurrenceId: string) { return this.deleteById("recurrences", userId, recurrenceId); }

  listRecurrenceExceptions(userId: string, competencia: Competencia) {
    return this.many("recurrence_exceptions", "user_id = ? and competencia = ?", [userId, competencia], mapRecurrenceExceptionRow);
  }

  upsertRecurrenceException(userId: string, input: UpsertRecurrenceExceptionInput, now = new Date()) {
    return this.inserted(this.insert("recurrence_exceptions", userId, {
      id: crypto.randomUUID(), recurrence_id: input.recurrenceId, competencia: input.competencia,
      action: input.action, override_entry_id: input.overrideEntryId ?? null, created_at: now.toISOString(),
    }, `on conflict(recurrence_id, competencia) do update set
      action = excluded.action, override_entry_id = excluded.override_entry_id
      where recurrence_exceptions.user_id = excluded.user_id`), mapRecurrenceExceptionRow);
  }

  async deleteRecurrenceEntriesFromMonth(userId: string, recurrenceId: string, fromCompetencia: Competencia, excludeEntryId?: string) {
    const { meta } = await this.remove("entries", "user_id = ? and recurrence_id = ? and recurrence_month >= ? and id is not ?",
      [userId, recurrenceId, fromCompetencia, excludeEntryId ?? null]).run();
    return meta.changes;
  }

  async deleteRecurrenceExceptionsFromMonth(userId: string, recurrenceId: string, fromCompetencia: Competencia) {
    const { meta } = await this.remove("recurrence_exceptions", "user_id = ? and recurrence_id = ? and competencia >= ?",
      [userId, recurrenceId, fromCompetencia]).run();
    return meta.changes;
  }

  listPluggyConnections(userId: string) {
    return this.many("pluggy_connections", "user_id = ?", [userId], mapPluggyConnectionRow, "order by created_at desc");
  }

  getPluggyConnectionById(userId: string, connectionId: string) {
    return this.one("pluggy_connections", "user_id = ? and id = ?", [userId, connectionId], mapPluggyConnectionRow);
  }

  findPluggyConnectionsByItemId(pluggyItemId: string) {
    if (!("system" in this.actor)) throw new Error("Acesso restrito à sincronização.");
    return this.many("pluggy_connections", "pluggy_item_id = ?", [pluggyItemId], mapPluggyConnectionRow);
  }

  listAllActivePluggyConnections() {
    if (!("system" in this.actor)) throw new Error("Acesso restrito à sincronização.");
    return this.many("pluggy_connections", "1", [], mapPluggyConnectionRow);
  }

  async createPluggyConnection(userId: string, input: CreatePluggyConnectionStorageInput, now = new Date()) {
    try {
      return await this.inserted(this.insert("pluggy_connections", userId, {
        ...connectionFields(input), id: crypto.randomUUID(), pluggy_item_id: input.pluggyItemId.trim(),
        created_at: now.toISOString(), updated_at: now.toISOString(),
      }), mapPluggyConnectionRow);
    } catch (error) {
      if (String(error).includes("UNIQUE constraint failed: pluggy_connections.user_id, pluggy_connections.pluggy_item_id")) {
        throw new Error("CONNECTION_DUPLICATE");
      }
      throw error;
    }
  }

  updatePluggyConnection(userId: string, connectionId: string, patch: UpdatePluggyConnectionStoragePatch, now = new Date()) {
    return this.updateById("pluggy_connections", userId, connectionId, {
      ...connectionFields(patch), updated_at: now.toISOString(),
    }, mapPluggyConnectionRow);
  }

  deletePluggyConnection(userId: string, connectionId: string) {
    return this.deleteById("pluggy_connections", userId, connectionId);
  }

  listPluggyAccountsByConnection(userId: string, connectionId: string) {
    return this.many("pluggy_accounts", "user_id = ? and connection_id = ?",
      [userId, connectionId], mapPluggyAccountRow, "order by name");
  }

  listPluggyAccountsForUsers(userIds: readonly string[]) {
    return this.many("pluggy_accounts", "user_id in (select value from json_each(?))",
      [JSON.stringify(userIds)], mapPluggyAccountRow, "order by name");
  }

  upsertPluggyAccount(userId: string, input: UpsertPluggyAccountStorageInput, now = new Date()) {
    const assignments = [
      "connection_id = excluded.connection_id", "type = excluded.type", "subtype = excluded.subtype",
      "name = excluded.name", "number_mask = excluded.number_mask", "balance_cents = excluded.balance_cents",
      "currency_code = excluded.currency_code", "updated_at = excluded.updated_at",
    ];
    if (input.cardId !== undefined) assignments.push("card_id = excluded.card_id");
    if (input.syncEnabled !== undefined) assignments.push("sync_enabled = excluded.sync_enabled");

    return this.inserted(this.insert("pluggy_accounts", userId, {
      id: crypto.randomUUID(), connection_id: input.connectionId, pluggy_account_id: input.pluggyAccountId,
      type: input.type, subtype: input.subtype, name: input.name, number_mask: input.numberMask,
      balance_cents: input.balanceCents, currency_code: input.currencyCode, card_id: input.cardId,
      sync_enabled: input.syncEnabled === undefined ? undefined : Number(input.syncEnabled),
      created_at: now.toISOString(), updated_at: now.toISOString(),
    }, `on conflict(user_id, pluggy_account_id) do update set ${assignments.join(", ")}`), mapPluggyAccountRow);
  }

  updatePluggyAccount(userId: string, accountId: string, patch: UpdatePluggyAccountStoragePatch, now = new Date()) {
    return this.updateById("pluggy_accounts", userId, accountId, {
      sync_enabled: patch.syncEnabled === undefined ? undefined : Number(patch.syncEnabled),
      card_id: patch.cardId, updated_at: now.toISOString(),
    }, mapPluggyAccountRow);
  }

  listPluggyCategoryRulesForUsers(userIds: readonly string[]) {
    return this.many("pluggy_category_rules", "user_id in (select value from json_each(?))",
      [JSON.stringify(userIds)], mapPluggyCategoryRuleRow, "order by created_at");
  }

  async upsertPluggyCategoryRule(userId: string, matchPattern: string, categoryId: string | null | undefined,
    now = new Date(), customDescription?: string | null) {
    const match = matchPattern.trim();
    const custom = customDescription === undefined ? undefined : customDescription?.trim() || null;
    // UPDATE first so clearing a field can use the other action already on the row.
    const row = await this.update("pluggy_category_rules", "user_id = ? and match_key = ?",
      [userId, match.toLowerCase()], { match_pattern: match, category_id: categoryId, custom_description: custom })
      .first<PluggyCategoryRuleRow>();
    if (row) return mapPluggyCategoryRuleRow(row);
    return this.inserted(this.insert("pluggy_category_rules", userId, {
      id: crypto.randomUUID(), match_pattern: match, match_key: match.toLowerCase(), category_id: categoryId,
      custom_description: custom, created_at: now.toISOString(),
    }, `on conflict(user_id, match_key) do update set match_pattern = excluded.match_pattern
      ${categoryId === undefined ? "" : ", category_id = excluded.category_id"}
      ${custom === undefined ? "" : ", custom_description = excluded.custom_description"}`), mapPluggyCategoryRuleRow);
  }

  deletePluggyCategoryRule(userId: string, ruleId: string) {
    return this.deleteById("pluggy_category_rules", userId, ruleId);
  }

  listReservesForUsers(userIds: readonly string[]) {
    return this.many("reserves", "user_id in (select value from json_each(?))",
      [JSON.stringify(userIds)], mapReserveRow, "order by balance_cents desc, name");
  }

  getReserveByIdForUsers(userIds: readonly string[], reserveId: string) {
    return this.one("reserves", "user_id in (select value from json_each(?)) and id = ?",
      [JSON.stringify(userIds), reserveId], mapReserveRow);
  }

  createReserve(userId: string, input: CreateReserveStorageInput, now = new Date()) {
    return this.inserted(this.insert("reserves", userId, {
      id: crypto.randomUUID(), connection_id: input.connectionId, external_source: input.externalSource,
      external_id: input.externalId, name: input.name.trim(), custom_name: input.customName?.trim() || null,
      institution_name: input.institutionName?.trim(), investment_type: input.investmentType,
      investment_subtype: input.investmentSubtype?.trim(), rate_label: input.rateLabel?.trim(),
      balance_cents: input.balanceCents, goal_cents: input.goalCents, flavor: input.flavor,
      is_hidden: input.isHidden === undefined ? undefined : Number(input.isHidden),
      synced_at: input.syncedAt, created_at: now.toISOString(), updated_at: now.toISOString(),
    }), mapReserveRow);
  }

  async upsertPluggyReservesBulk(userId: string, inputs: readonly UpsertPluggyReserveStorageInput[], now = new Date()) {
    const timestamp = now.toISOString();
    const imported = [
      "connection_id", "name", "institution_name", "investment_type", "investment_subtype", "rate_label", "balance_cents",
    ];
    const unchanged = imported.map(column => `reserves.${column} is excluded.${column}`).join(" and ");
    const rows = await this.batch<ReserveRow>(inputs.map(input => this.insert("reserves", userId, {
      id: crypto.randomUUID(), connection_id: input.connectionId, external_source: "pluggy", external_id: input.externalId,
      name: input.name.trim(), institution_name: input.institutionName.trim(), investment_type: input.investmentType,
      investment_subtype: input.investmentSubtype.trim(), rate_label: input.rateLabel.trim(),
      balance_cents: input.balanceCents, flavor: input.flavor, synced_at: input.syncedAt,
      created_at: timestamp, updated_at: timestamp,
    }, `on conflict(user_id, external_source, external_id) do update set
      ${imported.map(column => `${column} = excluded.${column}`).join(", ")},
      synced_at = case when ${unchanged} then reserves.synced_at else excluded.synced_at end,
      updated_at = case when ${unchanged} then reserves.updated_at else excluded.updated_at end`)));
    if (rows.length !== inputs.length) throw new Error("Não foi possível sincronizar as reservas para esta conta.");
    return rows.map(mapReserveRow);
  }

  updateReserve(userId: string, reserveId: string, patch: UpdateReserveStoragePatch, now = new Date()) {
    return this.updateById("reserves", userId, reserveId, {
      custom_name: patch.customName === undefined ? undefined : patch.customName?.trim() || null,
      balance_cents: patch.balanceCents, goal_cents: patch.goalCents, flavor: patch.flavor,
      institution_name: patch.institutionName?.trim(), is_hidden: patch.isHidden === undefined ? undefined : Number(patch.isHidden),
      updated_at: now.toISOString(),
    }, mapReserveRow);
  }

  deleteReserve(userId: string, reserveId: string) { return this.deleteById("reserves", userId, reserveId); }
}
