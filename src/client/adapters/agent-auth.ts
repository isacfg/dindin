import { z } from "zod";

const grant = z.object({ capability: z.string(), status: z.string() });
export const agentSchema = z.object({
  agent_id: z.string(),
  name: z.string(),
  agent_capability_grants: z.array(grant),
});
const messages = z.object({ error: z.string().optional(), message: z.string().optional() });

const labels: Record<string, string> = {
  list_payables: "Consultar contas a pagar",
  classify_expense: "Sugerir emoji e categoria com Gemini",
  create_payable: "Registrar contas pendentes",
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
      throw new Error("Por segurança, saia e entre novamente antes de aprovar o agente.");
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
  async get(id: string) {
    return agentSchema.parse(await request(`/agent/get?agent_id=${encodeURIComponent(id)}`));
  },
  approve(id: string, code: string, capabilities: string[]) {
    return request("/agent/approve-capability", { agent_id: id, user_code: code, action: "approve", capabilities, ttl: 3600 });
  },
  revoke(id: string) {
    return request("/agent/revoke", { agent_id: id });
  },
};
