import { z } from "zod";
import {
  competenciaSchema,
  createCardRequestSchema,
  createCategoryRequestSchema,
  createReserveRequestSchema,
  householdResponseSchema,
  monthOwnerScopeSchema,
  pluggyConnectionsListResponseSchema,
  savePayableSchema,
  saveReceivableSchema,
  savePluggyRuleRequestSchema,
  updateCardRequestSchema,
  updateCategoryRequestSchema,
  updatePluggyAccountRequestSchema,
  updateProfileRequestSchema,
} from "../../shared/domain.ts";
import type { AuthenticatedUser } from "../adapters/types.ts";

type ToolRequest = { path: string; body?: object; method?: "GET" | "POST" | "PATCH" | "DELETE" };
export type AgentApi = (user: AuthenticatedUser, path: string, body?: object, method?: ToolRequest["method"]) => Promise<Response>;

function tool<Input extends z.ZodType<object>>(
  description: string,
  schema: Input,
  request: (input: z.infer<Input>) => ToolRequest,
  readOnly = true,
  project: (data: unknown) => unknown = data => data,
) {
  return {
    description, readOnly,
    input: z.toJSONSchema(schema, { io: "input" }),
    validate(args: unknown) {
      const parsed = schema.safeParse(args ?? {});
      return parsed.success ? request(parsed.data) : null;
    },
    project,
  };
}

const empty = z.strictObject({});
const id = z.string().min(1).max(128);
const entityChange = <T extends z.ZodType<object>>(changes: T) => z.strictObject({ id, changes });
const expense = z.object({ description: z.string().trim().min(1).max(120) });
const pendingBill = savePayableSchema.omit({ paidOn: true, emoji: true }).extend({
  purchasedOn: z.string().nullable().optional(),
  note: z.string().max(500).optional(),
});
const pendingReceivable = saveReceivableSchema.omit({ receivedOn: true, affectsBalance: true }).extend({
  note: z.string().max(500).optional(),
}).strict();
const updateReserveSettings = z.strictObject({
  customName: z.string().trim().max(80).nullable().optional(),
  goalCents: z.number().int().positive().nullable().optional(),
  flavor: createCategoryRequestSchema.shape.flavor.optional(),
  isHidden: z.boolean().optional(),
});

function monthPath(prefix: string, month?: string, owner = "me") {
  return `${prefix}${month ? `/${month}` : ""}?owner=${owner}`;
}

export const agentTools = {
  list_payables: tool("Listar contas a pagar e despesas fixas. Sem mês, retorna todas as contas e os fixos do mês atual.", z.object({ month: competenciaSchema.optional() }),
    ({ month }) => ({ path: month ? `/api/payables?month=${month}` : "/api/payables" })),
  classify_expense: tool("Sugerir emoji e categoria para uma descrição usando Gemini Decision 1.", expense,
    body => ({ path: "/api/expense-classification", body })),
  create_payable: tool("Registrar uma conta pendente sem efetuar ou marcar pagamento.", pendingBill,
    body => ({ path: "/api/payables", body: { note: "", purchasedOn: null, ...body, paidOn: null } }), false),
  list_receivables: tool("Listar suas contas a receber por mês de vencimento, incluindo devedor e data de recebimento.", z.strictObject({ month: competenciaSchema.optional() }),
    ({ month }) => ({ path: month ? `/api/receivables?month=${month}` : "/api/receivables" })),
  create_receivable: tool("Registrar uma conta a receber pendente para um devedor, sem marcar recebimento.", pendingReceivable,
    body => ({ path: "/api/receivables", body: { note: "", ...body, receivedOn: null, affectsBalance: false } }), false),
  get_profile: tool("Consultar nome, tema e mascote da sua conta.", empty, () => ({ path: "/api/profile" })),
  list_months: tool("Listar as competências com lançamentos na sua conta.", empty, () => ({ path: "/api/agent-data/months" })),
  get_month: tool("Consultar lançamentos, lançamentos ignorados, faturas, categorias e totais de uma competência. Por padrão, apenas seus dados.", z.strictObject({
    month: competenciaSchema,
    owner: monthOwnerScopeSchema.optional(),
  }), ({ month, owner }) => ({ path: monthPath("/api/months", month, owner) })),
  get_household: tool("Consultar o espaço do casal e seus membros.", empty, () => ({ path: "/api/household" }), true, data => {
    const { household } = householdResponseSchema.parse(data);
    return { household: household ? { id: household.id, name: household.name, members: household.members } : null };
  }),
  list_recurrences: tool("Listar suas regras de renda e despesa recorrente.", empty, () => ({ path: "/api/agent-data/recurrences" })),
  list_categories: tool("Listar suas categorias e quantos lançamentos as usam.", empty, () => ({ path: "/api/categories" })),
  list_cards: tool("Listar seus cartões cadastrados.", empty, () => ({ path: "/api/cards" })),
  list_reserves: tool("Consultar reservas e metas. Por padrão, apenas as suas.", z.strictObject({ owner: monthOwnerScopeSchema.optional() }),
    ({ owner }) => ({ path: monthPath("/api/reserves", undefined, owner) })),
  list_open_finance: tool("Consultar bancos conectados, contas, saldos, status e preferências de sincronização.", empty,
    () => ({ path: "/api/pluggy/connections" }), true, data => ({
      connections: pluggyConnectionsListResponseSchema.parse(data).connections.map(connection => ({
        id: connection.id,
        label: connection.label,
        institutionName: connection.institutionName,
        status: connection.status,
        lastSyncedAt: connection.lastSyncedAt,
        lastError: connection.lastError,
        accounts: connection.accounts.map(account => ({
          id: account.id, type: account.type, name: account.name, numberMask: account.numberMask,
          balanceCents: account.balanceCents, currencyCode: account.currencyCode, cardId: account.cardId, syncEnabled: account.syncEnabled,
        })),
      })),
    })),
  list_transaction_rules: tool("Consultar suas regras de categorização e renomeação.", empty,
    () => ({ path: "/api/pluggy/rules?owner=me" })),
  update_preferences: tool("Alterar nome de exibição, tema ou mascote.", updateProfileRequestSchema,
    body => ({ path: "/api/profile", method: "PATCH", body }), false),
  create_category: tool("Criar uma categoria.", createCategoryRequestSchema, body => ({ path: "/api/categories", body }), false),
  update_category: tool("Alterar o nome, ícone ou cor de uma categoria sua.", entityChange(updateCategoryRequestSchema),
    ({ id, changes }) => ({ path: `/api/categories/${encodeURIComponent(id)}`, method: "PATCH", body: changes }), false),
  create_card: tool("Cadastrar um cartão manual por nome e cor.", createCardRequestSchema, body => ({ path: "/api/cards", body }), false),
  update_card: tool("Alterar o nome ou a cor de um cartão seu.", entityChange(updateCardRequestSchema),
    ({ id, changes }) => ({ path: `/api/cards/${encodeURIComponent(id)}`, method: "PATCH", body: changes }), false),
  create_reserve: tool("Cadastrar uma reserva manual.", createReserveRequestSchema, body => ({ path: "/api/reserves", body }), false),
  update_reserve_settings: tool("Alterar apelido, meta, cor ou visibilidade de uma reserva sua.", entityChange(updateReserveSettings),
    ({ id, changes }) => ({ path: `/api/reserves/${encodeURIComponent(id)}?owner=me`, method: "PATCH", body: changes }), false),
  update_connected_account: tool("Configurar a sincronização ou o vínculo com um cartão para uma conta conectada sua.", entityChange(updatePluggyAccountRequestSchema),
    ({ id, changes }) => ({ path: `/api/pluggy/accounts/${encodeURIComponent(id)}`, method: "PATCH", body: changes }), false),
  rename_connection: tool("Alterar o apelido de uma conexão Open Finance sua.", z.strictObject({ id, label: z.string().trim().min(1).max(80) }),
    ({ id, label }) => ({ path: `/api/pluggy/connections/${encodeURIComponent(id)}`, method: "PATCH", body: { label } }), false),
  save_transaction_rule: tool("Criar ou ajustar uma regra de categoria ou nome para futuras sincronizações do Open Finance.", savePluggyRuleRequestSchema,
    body => ({ path: "/api/pluggy/rules", body }), false),
  delete_transaction_rule: tool("Excluir uma regra automática de renomeação ou categorização da sua conta.", z.strictObject({ id }),
    ({ id }) => ({ path: `/api/pluggy/rules/${encodeURIComponent(id)}?owner=me`, method: "DELETE" }), false),
};

export function getAgentTool(name: string) {
  return Object.hasOwn(agentTools, name) ? agentTools[name as keyof typeof agentTools] : undefined;
}
