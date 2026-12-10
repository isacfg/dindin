import { z } from "zod";

const deviceSchema = z.object({ id: z.string(), name: z.string(), status: z.string() });
const messages = z.object({ message: z.string().optional() });

async function request(path: string, body?: object): Promise<unknown> {
  const response = await fetch(`/api/auth${path}`, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : undefined);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = messages.safeParse(data);
    throw new Error(error.success && error.data.message ? error.data.message : "Não foi possível atualizar o dispositivo do agente.");
  }
  return data;
}

export const agentApi = {
  async createHost(name: string) {
    return z.object({ enrollmentToken: z.string() }).parse(await request("/host/create", { name }));
  },
  async listHosts() {
    const { hosts } = z.object({ hosts: z.array(deviceSchema) }).parse(await request("/host/list"));
    return hosts.filter(host => host.status === "active" || host.status === "pending_enrollment");
  },
  revokeHost(id: string) {
    return request("/host/revoke", { host_id: id });
  },
};
