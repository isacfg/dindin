import {
  CATEGORY_FLAVORS,
  DEFAULT_CATEGORIES,
  formatCurrencyBRL,
  type Card,
  type Category,
  type CategoryFlavorId,
  type Competencia,
  type Entry,
  type Profile,
  type Recurrence,
  type RecurrenceException,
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

export interface DemoCategorySummary {
  category: Category;
  amountCents: number;
  percentOfExpenses: number;
}

export interface DemoInvoiceItem {
  entry: Entry;
  category: Category | null;
  isFixed: boolean;
}

export interface DemoInvoiceSummary {
  card: Card;
  totalCents: number;
  fixedCount: number;
  items: DemoInvoiceItem[];
}

export interface DemoCompetenciaSummary {
  competencia: Competencia;
  incomeCents: number;
  expenseCents: number;
  sobraCents: number;
  freePercent: number;
  incomeCount: number;
  expenseCount: number;
  categoryBreakdown: DemoCategorySummary[];
  invoices: DemoInvoiceSummary[];
}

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

export function summarizeDemoCompetencia(
  state: DemoState,
  competencia: Competencia = state.activeCompetencia,
): DemoCompetenciaSummary {
  const monthEntries = state.entries.filter(
    (entry) => entry.competencia === competencia,
  );
  const incomeEntries = monthEntries.filter((entry) => entry.kind === "income");
  const expenseEntries = monthEntries.filter(
    (entry) => entry.kind === "expense",
  );

  const incomeCents = incomeEntries.reduce(
    (sum, entry) => sum + entry.amountCents,
    0,
  );
  const expenseCents = expenseEntries.reduce(
    (sum, entry) => sum + entry.amountCents,
    0,
  );
  const sobraCents = incomeCents - expenseCents;
  const freePercent =
    incomeCents > 0
      ? Math.round((sobraCents / incomeCents) * 100)
      : 0;

  const categoryTotalsMap = new Map<string, number>();
  for (const entry of expenseEntries) {
    if (!entry.categoryId) continue;
    categoryTotalsMap.set(
      entry.categoryId,
      (categoryTotalsMap.get(entry.categoryId) ?? 0) + entry.amountCents,
    );
  }

  const categoryById = new Map(state.categories.map((cat) => [cat.id, cat]));

  const categoryBreakdown: DemoCategorySummary[] = state.categories
    .map((category) => {
      const amountCents = categoryTotalsMap.get(category.id) ?? 0;
      const percentOfExpenses =
        expenseCents > 0 ? Math.round((amountCents / expenseCents) * 100) : 0;
      return { category, amountCents, percentOfExpenses };
    })
    .filter((item) => item.amountCents > 0)
    .sort((a, b) => b.amountCents - a.amountCents);

  const invoices: DemoInvoiceSummary[] = state.cards
    .map((card) => {
      const items: DemoInvoiceItem[] = expenseEntries
        .filter((entry) => entry.cardId === card.id)
        .map((entry) => ({
          entry,
          category: entry.categoryId
            ? (categoryById.get(entry.categoryId) ?? null)
            : null,
          isFixed: entry.recurrenceId !== null,
        }))
        .sort((a, b) => Number(b.isFixed) - Number(a.isFixed));

      const totalCents = items.reduce(
        (sum, item) => sum + item.entry.amountCents,
        0,
      );
      const fixedCount = items.filter((item) => item.isFixed).length;

      return { card, totalCents, fixedCount, items };
    })
    .filter((invoice) => invoice.items.length > 0);

  return {
    competencia,
    incomeCents,
    expenseCents,
    sobraCents,
    freePercent,
    incomeCount: incomeEntries.length,
    expenseCount: expenseEntries.length,
    categoryBreakdown,
    invoices,
  };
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
