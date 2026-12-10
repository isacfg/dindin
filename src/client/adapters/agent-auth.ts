import { z } from "zod";

const grant = z.object({ capability: z.string(), status: z.string() });
export const agentSchema = z.object({
  agent_id: z.string(),
  name: z.string(),
  agent_capability_grants: z.array(grant),
});
const pendingApprovalSchema = z.object({
  approval_id: z.string(),
  agent_id: z.string(),
  agent_name: z.string(),
  capabilities: z.array(z.string()),
  expires_in: z.number(),
});
export type PendingApproval = z.infer<typeof pendingApprovalSchema>;

export class AgentReauthenticationRequired extends Error {}

const messages = z.object({ error: z.string().optional(), message: z.string().optional() });

const labels: Record<string, string> = {
  list_receivables: "Consultar contas a receber",
  create_receivable: "Criar contas a receber pendentes",
  list_payables: "Consultar contas a pagar",
  classify_expense: "Sugerir emoji e categoria com Gemini",
  create_payable: "Registrar contas pendentes",
  get_profile: "Consultar preferências da conta",
  list_months: "Consultar os meses com lançamentos",
  get_month: "Consultar lançamentos, faturas e resumo mensal",
  get_household: "Consultar espaço do casal",
  list_recurrences: "Consultar renda e despesas recorrentes",
  list_categories: "Consultar categorias",
  list_cards: "Consultar cartões",
  list_reserves: "Consultar reservas e metas",
  list_open_finance: "Consultar conexões e saldos do Open Finance",
  list_transaction_rules: "Consultar regras automáticas",
  update_preferences: "Alterar preferências da conta",
  create_category: "Criar categorias",
  update_category: "Editar categorias",
  create_card: "Cadastrar cartões manuais",
  update_card: "Editar cartões",
  create_reserve: "Cadastrar reservas manuais",
  update_reserve_settings: "Configurar reservas e metas",
  update_connected_account: "Configurar contas conectadas",
  rename_connection: "Renomear conexões do Open Finance",
  save_transaction_rule: "Criar ou editar regras automáticas",
  delete_transaction_rule: "Excluir regras automáticas",
};

export function capabilityLabel(capability: string): string {
  return labels[capability] ?? capability;
}

async function request(path: string, body?: object): Promise<unknown> {
  const response = await fetch(`/api/auth${path}`, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : undefined);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = messages.safeParse(data);
    if (error.success && error.data.error === "fresh_session_required") {
      throw new AgentReauthenticationRequired("Confirme sua identidade com a passkey para aprovar o agente.");
    }
    throw new Error(error.success && error.data.message ? error.data.message : "Não foi possível concluir a operação do agente.");
  }
  return data;
}

export const agentApi = {
  async createHost(name: string) {
    return z.object({ enrollmentToken: z.string() }).parse(await request("/host/create", { name }));
  },
  async list() {
    return z.object({ agents: z.array(agentSchema) }).parse(await request("/agent/list?status=active")).agents;
  },
  async listPending() {
    return z.object({ requests: z.array(pendingApprovalSchema) }).parse(await request("/agent/pending-approvals")).requests;
  },
  async get(id: string) {
    return agentSchema.parse(await request(`/agent/get?agent_id=${encodeURIComponent(id)}`));
  },
  approve(id: string, code: string, capabilities: string[], approvalId?: string) {
    return request("/agent/approve-capability", { ...(approvalId ? { approval_id: approvalId } : { agent_id: id }), user_code: code.trim(), action: "approve", capabilities, ttl: 3600 });
  },
  revoke(id: string) {
    return request("/agent/revoke", { agent_id: id });
  },
};
