import {
  CATEGORY_FLAVORS,
  DEFAULT_CATEGORIES,
  clampDateToCompetencia,
  createEntryRequestSchema,
  formatCurrencyBRL,
  shiftCompetencia,
  summarizeCompetencia,
  updateEntryRequestSchema,
  type Card,
  type Category,
  type CategoryBreakdownItem,
  type CategoryFlavorId,
  type Competencia,
  type CreateEntryRequest,
  type Entry,
  type InvoiceItem,
  type InvoiceSummary,
  type MascotFlavorId,
  type MonthSummaryResponse,
  type Profile,
  type Recurrence,
  type RecurrenceException,
  type ThemeMode,
  type UpdateEntryRequest,
} from "../../shared/index.ts";

export const DEMO_STORAGE_KEY = "dindin:demo-state";
export const DEMO_DEFAULT_COMPETENCIA: Competencia = "2026-12";

export interface DemoState {
  version: 1;
  activeCompetencia: Competencia;
  profile: Profile;
  categories: Category[];
  cards: Card[];
  recurrences: Recurrence[];
  entries: Entry[];
  recurrenceExceptions: RecurrenceException[];
}

export type DemoCategorySummary = CategoryBreakdownItem;
export type DemoInvoiceItem = InvoiceItem;
export type DemoInvoiceSummary = InvoiceSummary;
export type DemoCompetenciaSummary = MonthSummaryResponse;

const SEED_TIMESTAMP = "2026-12-01T10:00:00.000Z";
const DEMO_USER_ID = "demo-user";
const NUBANK_CARD_ID = "demo-card-nubank";

function buildDefaultCategories(): Category[] {
  return DEFAULT_CATEGORIES.map((seed) => ({
    id: `demo-cat-${seed.flavor}`,
    userId: DEMO_USER_ID,
    name: seed.name,
    icon: seed.icon,
    flavor: seed.flavor,
    isDefault: true,
    sortOrder: seed.sortOrder,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  }));
}

/**
 * Cria o estado inicial demonstrativo de Dezembro (UC-02 / DESIGN.md):
 * R$ 5.200 de entradas, R$ 3.360 de gastos nas 5 categorias padrão, R$ 1.840 de Sobra (35% livre)
 * e Fatura Nubank exemplo com assinaturas fixas (Netflix, Google AI Pro) e compras avulsas.
 */
export function createInitialDemoState(): DemoState {
  const categories = buildDefaultCategories();
  const categoryByFlavor = new Map<CategoryFlavorId, string>(
    categories.map((cat) => [cat.flavor, cat.id]),
  );

  const moradiaId = categoryByFlavor.get("goiaba")!;
  const mercadoId = categoryByFlavor.get("maracuja")!;
  const transporteId = categoryByFlavor.get("ceu")!;
  const lazerId = categoryByFlavor.get("acai")!;
  const assinaturasId = categoryByFlavor.get("cupuacu")!;

  const recurrences: Recurrence[] = [
    {
      id: "demo-rec-salario",
      userId: DEMO_USER_ID,
      kind: "income",
      amountCents: 460000,
      description: "Salário",
      categoryId: null,
      cardId: null,
      dayOfMonth: 5,
      startMonth: DEMO_DEFAULT_COMPETENCIA,
      endMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-rec-aluguel",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 155000,
      description: "Aluguel",
      categoryId: moradiaId,
      cardId: null,
      dayOfMonth: 5,
      startMonth: DEMO_DEFAULT_COMPETENCIA,
      endMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-rec-netflix",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 6000,
      description: "Netflix",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      dayOfMonth: 10,
      startMonth: DEMO_DEFAULT_COMPETENCIA,
      endMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-rec-google-ai",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 10000,
      description: "Google AI Pro",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      dayOfMonth: 12,
      startMonth: DEMO_DEFAULT_COMPETENCIA,
      endMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-rec-spotify",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 9000,
      description: "Spotify e nuvem",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      dayOfMonth: 15,
      startMonth: DEMO_DEFAULT_COMPETENCIA,
      endMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ];

  const entries: Entry[] = [
    {
      id: "demo-ent-salario",
      userId: DEMO_USER_ID,
      kind: "income",
      amountCents: 460000,
      occurredOn: "2026-12-05",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Salário",
      categoryId: null,
      cardId: null,
      recurrenceId: "demo-rec-salario",
      recurrenceMonth: DEMO_DEFAULT_COMPETENCIA,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-extra",
      userId: DEMO_USER_ID,
      kind: "income",
      amountCents: 60000,
      occurredOn: "2026-12-12",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Extra",
      categoryId: null,
      cardId: null,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-aluguel",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 155000,
      occurredOn: "2026-12-05",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Aluguel",
      categoryId: moradiaId,
      cardId: null,
      recurrenceId: "demo-rec-aluguel",
      recurrenceMonth: DEMO_DEFAULT_COMPETENCIA,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-mercado-1",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 52000,
      occurredOn: "2026-12-08",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Supermercado do mês",
      categoryId: mercadoId,
      cardId: null,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-mercado-2",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 26000,
      occurredOn: "2026-12-15",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Feira e padaria",
      categoryId: mercadoId,
      cardId: null,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-transporte-1",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 28000,
      occurredOn: "2026-12-09",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Combustível",
      categoryId: transporteId,
      cardId: null,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-transporte-2",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 14000,
      occurredOn: "2026-12-14",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Uber",
      categoryId: transporteId,
      cardId: NUBANK_CARD_ID,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-lazer-1",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 24000,
      occurredOn: "2026-12-13",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Cinema e jantar",
      categoryId: lazerId,
      cardId: NUBANK_CARD_ID,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-lazer-2",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 12000,
      occurredOn: "2026-12-18",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Passeio domingo",
      categoryId: lazerId,
      cardId: null,
      recurrenceId: null,
      recurrenceMonth: null,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-netflix",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 6000,
      occurredOn: "2026-12-10",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Netflix",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      recurrenceId: "demo-rec-netflix",
      recurrenceMonth: DEMO_DEFAULT_COMPETENCIA,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-google-ai",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 10000,
      occurredOn: "2026-12-12",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Google AI Pro",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      recurrenceId: "demo-rec-google-ai",
      recurrenceMonth: DEMO_DEFAULT_COMPETENCIA,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      id: "demo-ent-spotify",
      userId: DEMO_USER_ID,
      kind: "expense",
      amountCents: 9000,
      occurredOn: "2026-12-15",
      competencia: DEMO_DEFAULT_COMPETENCIA,
      description: "Spotify e nuvem",
      categoryId: assinaturasId,
      cardId: NUBANK_CARD_ID,
      recurrenceId: "demo-rec-spotify",
      recurrenceMonth: DEMO_DEFAULT_COMPETENCIA,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ];

  return {
    version: 1,
    activeCompetencia: DEMO_DEFAULT_COMPETENCIA,
    profile: {
      userId: DEMO_USER_ID,
      displayName: "Visitante",
      theme: "light",
      mascotFlavor: "limao",
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    categories,
    cards: [
      {
        id: NUBANK_CARD_ID,
        userId: DEMO_USER_ID,
        name: "Nubank",
        color: "acai",
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
    recurrences,
    entries,
    recurrenceExceptions: [],
  };
}

function isValidDemoState(value: unknown): value is DemoState {
  if (!value || typeof value !== "object") {
    return false;
  }
  const candidate = value as Partial<DemoState>;
  return (
    candidate.version === 1 &&
    typeof candidate.activeCompetencia === "string" &&
    Boolean(candidate.profile) &&
    Array.isArray(candidate.categories) &&
    Array.isArray(candidate.cards) &&
    Array.isArray(candidate.recurrences) &&
    Array.isArray(candidate.entries) &&
    Array.isArray(candidate.recurrenceExceptions)
  );
}

export function saveDemoState(
  storage: Storage | null,
  state: DemoState,
): DemoState {
  try {
    storage?.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage indisponível ou bloqueado; mantém estado em memória.
  }
  return state;
}

export function loadDemoState(storage: Storage | null): DemoState {
  try {
    const raw = storage?.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidDemoState(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Conteúdo inválido em storage; reinicia semente demonstrativa.
  }

  return saveDemoState(storage, createInitialDemoState());
}

export function resetDemoState(storage: Storage | null): DemoState {
  return saveDemoState(storage, createInitialDemoState());
}

export function setDemoCompetencia(
  storage: Storage | null,
  state: DemoState,
  competencia: Competencia,
): DemoState {
  return saveDemoState(storage, {
    ...state,
    activeCompetencia: competencia,
  });
}

export interface UpdateDemoProfilePatch {
  theme?: ThemeMode;
  mascotFlavor?: MascotFlavorId;
  displayName?: string;
}

export function updateDemoProfile(
  storage: Storage | null,
  state: DemoState,
  patch: UpdateDemoProfilePatch,
  now: Date = new Date(),
): DemoState {
  return saveDemoState(storage, {
    ...state,
    profile: {
      ...state.profile,
      ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
      ...(patch.mascotFlavor !== undefined
        ? { mascotFlavor: patch.mascotFlavor }
        : {}),
      ...(patch.displayName !== undefined
        ? { displayName: patch.displayName }
        : {}),
      updatedAt: now.toISOString(),
    },
  });
}

export function addDemoEntry(
  storage: Storage | null,
  state: DemoState,
  input: CreateEntryRequest,
  now: Date = new Date("2026-12-18T12:00:00.000Z"),
): DemoState {
  const parsed = createEntryRequestSchema.parse(input);
  let resolvedCategoryId: string | null = null;
  let resolvedCardId: string | null = null;
  let defaultDescription = "Renda";

  if (parsed.kind === "expense") {
    const category = state.categories.find((c) => c.id === parsed.categoryId);
    if (!category) {
      throw new Error("Categoria não encontrada.");
    }
    resolvedCategoryId = category.id;
    defaultDescription = category.name;

    if (parsed.cardId) {
      const card = state.cards.find((c) => c.id === parsed.cardId);
      if (!card) {
        throw new Error("Cartão não encontrado.");
      }
      resolvedCardId = card.id;
    }
  }

  const trimmedDescription = parsed.description?.trim() ?? "";
  const description = trimmedDescription || defaultDescription;
  const competencia = parsed.occurredOn.slice(0, 7) as Competencia;
  const timestamp = now.toISOString();

  const entry: Entry = {
    id: `demo-ent-${crypto.randomUUID()}`,
    userId: state.profile.userId,
    kind: parsed.kind,
    amountCents: parsed.amountCents,
    occurredOn: parsed.occurredOn,
    competencia,
    description,
    categoryId: resolvedCategoryId,
    cardId: resolvedCardId,
    recurrenceId: null,
    recurrenceMonth: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return saveDemoState(storage, {
    ...state,
    activeCompetencia: competencia,
    entries: [entry, ...state.entries],
  });
}

export function updateDemoEntry(
  storage: Storage | null,
  state: DemoState,
  entryId: string,
  patch: UpdateEntryRequest,
  now: Date = new Date("2026-12-18T12:00:00.000Z"),
): DemoState {
  const parsed = updateEntryRequestSchema.parse(patch);
  const existing = state.entries.find((item) => item.id === entryId);
  if (!existing) {
    throw new Error("Lançamento não encontrado.");
  }

  let nextCategoryId = existing.categoryId;
  let nextCardId = existing.cardId;
  let resolvedCategoryName: string | undefined;

  if (existing.kind === "expense") {
    if (parsed.categoryId !== undefined) {
      if (parsed.categoryId === null) {
        throw new Error("Gasto exige uma categoria válida.");
      }
      const category = state.categories.find((c) => c.id === parsed.categoryId);
      if (!category) {
        throw new Error("Categoria não encontrada.");
      }
      nextCategoryId = category.id;
      resolvedCategoryName = category.name;
    } else if (existing.categoryId) {
      resolvedCategoryName = state.categories.find(
        (c) => c.id === existing.categoryId,
      )?.name;
    }

    if (parsed.cardId !== undefined) {
      if (parsed.cardId === null) {
        nextCardId = null;
      } else {
        const card = state.cards.find((c) => c.id === parsed.cardId);
        if (!card) {
          throw new Error("Cartão não encontrado.");
        }
        nextCardId = card.id;
      }
    }
  } else {
    if (parsed.categoryId != null || parsed.cardId != null) {
      throw new Error("Ganho não deve informar categoria ou cartão.");
    }
  }

  const nextOccurredOn = parsed.occurredOn ?? existing.occurredOn;
  const nextCompetencia = (
    parsed.occurredOn
      ? parsed.occurredOn.slice(0, 7)
      : existing.competencia
  ) as Competencia;

  let nextDescription = existing.description;
  if (parsed.description !== undefined) {
    const trimmed = parsed.description.trim();
    const defaultDescription =
      existing.kind === "expense"
        ? (resolvedCategoryName ?? "Gasto")
        : "Renda";
    nextDescription = trimmed || defaultDescription;
  }

  const updated: Entry = {
    ...existing,
    amountCents: parsed.amountCents ?? existing.amountCents,
    occurredOn: nextOccurredOn,
    competencia: nextCompetencia,
    description: nextDescription,
    categoryId: nextCategoryId,
    cardId: nextCardId,
    updatedAt: now.toISOString(),
  };

  return saveDemoState(storage, {
    ...state,
    entries: state.entries.map((item) =>
      item.id === entryId ? updated : item,
    ),
  });
}

export function deleteDemoEntry(
  storage: Storage | null,
  state: DemoState,
  entryId: string,
): DemoState {
  const exists = state.entries.some((item) => item.id === entryId);
  if (!exists) {
    throw new Error("Lançamento não encontrado.");
  }

  return saveDemoState(storage, {
    ...state,
    entries: state.entries.filter((item) => item.id !== entryId),
  });
}

export function copyPreviousDemoIncome(
  storage: Storage | null,
  state: DemoState,
  competencia: Competencia,
  now: Date = new Date("2026-12-18T12:00:00.000Z"),
): DemoState {
  const hasTargetIncome = state.entries.some(
    (entry) => entry.competencia === competencia && entry.kind === "income",
  );
  if (hasTargetIncome) {
    throw new Error("Esta competência já possui renda cadastrada.");
  }

  const sourceCompetencia = shiftCompetencia(competencia, -1);
  const previousIncomes = state.entries.filter(
    (entry) =>
      entry.competencia === sourceCompetencia && entry.kind === "income",
  );
  if (previousIncomes.length === 0) {
    throw new Error("Nenhuma renda encontrada no mês anterior.");
  }

  const timestamp = now.toISOString();
  const copied: Entry[] = previousIncomes.map((source) => ({
    id: `demo-ent-${crypto.randomUUID()}`,
    userId: state.profile.userId,
    kind: "income",
    amountCents: source.amountCents,
    occurredOn: clampDateToCompetencia(source.occurredOn, competencia),
    competencia,
    description: source.description,
    categoryId: null,
    cardId: null,
    recurrenceId: null,
    recurrenceMonth: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  }));

  return saveDemoState(storage, {
    ...state,
    entries: [...copied, ...state.entries],
  });
}

export function summarizeDemoCompetencia(
  state: DemoState,
  competencia: Competencia = state.activeCompetencia,
  now: Date = new Date("2026-12-18T12:00:00.000Z"),
): MonthSummaryResponse {
  return summarizeCompetencia({
    competencia,
    entries: state.entries,
    categories: state.categories,
    cards: state.cards,
    now,
  });
}

export function formatCompetenciaLabel(competencia: Competencia): string {
  const [yearStr, monthStr] = competencia.split("-");
  const monthNames = [
    "Janeiro",
    "Fevereiro",
    "Março",
    "Abril",
    "Maio",
    "Junho",
    "Julho",
    "Agosto",
    "Setembro",
    "Outubro",
    "Novembro",
    "Dezembro",
  ];
  const monthIndex = Number(monthStr) - 1;
  const monthName = monthNames[monthIndex] ?? competencia;
  return `${monthName} ${yearStr}`;
}

export function describeFlavorColor(
  flavor: CategoryFlavorId,
  theme: "light" | "dark",
) {
  return CATEGORY_FLAVORS[flavor][theme];
}

export { formatCurrencyBRL };
