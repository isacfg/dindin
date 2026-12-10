import { agentAuth, type AgentAuthOptions } from "@better-auth/agent-auth";
import { APIError } from "better-auth/api";
import { decodeJwt } from "jose";
import { z } from "zod";
import { agentTools, getAgentTool, type AgentApi } from "./agent-tools.ts";

export type { AgentApi } from "./agent-tools.ts";

const capabilities = Object.entries(agentTools).map(([name, tool]) => ({
  name,
  description: tool.description,
  input: tool.input,
})) satisfies NonNullable<AgentAuthOptions["capabilities"]>;

export function dindinAgentAuth(callApi: AgentApi) {
  return agentAuth({
    providerName: "dindin",
    providerDescription: "Acesso delegado a consultas e configurações do dindin.",
    modes: ["delegated"],
    approvalMethods: ["device_authorization"],
    deviceAuthorizationPage: "/device/capabilities",
    allowDynamicHostRegistration: false,
    defaultHostCapabilities: [],
    jtiCacheStorage: "secondary-storage",
    jwksCacheStorage: "secondary-storage",
    capabilities,
    async onExecute({ capability, arguments: args, agentSession }) {
      if (agentSession.type !== "delegated" || !agentSession.user) {
        throw new APIError("FORBIDDEN", { message: "Esta capacidade exige uma conta delegada." });
      }
      const { id, email, name } = agentSession.user;
      const owner = { id, email, displayName: name };
      const tool = getAgentTool(capability);
      if (!tool) throw new APIError("FORBIDDEN");
      const input = tool.validate(args);
      if (!input) throw new APIError("BAD_REQUEST", { message: "Dados inválidos." });
      const response = await callApi(owner, input.path, input.body, input.method);
      if (response.ok) return tool.project(await response.json());
      const body = z.object({ error: z.object({ message: z.string() }) }).safeParse(await response.json().catch(() => null));
      const message = body.success ? body.data.error.message : "O dindin não conseguiu executar a solicitação.";
      throw new APIError(response.status === 503 ? "SERVICE_UNAVAILABLE" : response.status === 403 ? "FORBIDDEN" : "BAD_REQUEST", { message });
    },
  });
}

const agentPaths = new Set([
  "/agent/register", "/agent/list", "/agent/get", "/agent/revoke", "/agent/revoke-capability",
  "/agent/request-capability", "/agent/approve-capability", "/agent/status", "/agent/device/code",
  "/host/create", "/host/enroll", "/host/list", "/host/revoke",
  "/capability/list", "/capability/describe", "/capability/execute",
]);

type PendingApprovalRow = {
  approvalId: string;
  agentId: string;
  agentName: string;
  requested: string | null;
  pending: string | null;
  expiresIn: number;
};

async function listPendingAgentApprovals(db: D1Database, userId: string) {
  const { results } = await db.prepare(
    `select r.id as approvalId, a.id as agentId, a.name as agentName,
       r.capabilities as requested, group_concat(distinct g.capability) as pending,
       unixepoch(r.expiresAt) - unixepoch() as expiresIn
     from approvalRequest r
     join agent a on a.id = r.agentId
     join agentHost h on h.id = a.hostId
     left join agentCapabilityGrant g on g.agentId = a.id and g.status = 'pending'
     where r.status = 'pending' and r.method = 'device_authorization'
       and unixepoch(r.expiresAt) > unixepoch()
       and a.mode = 'delegated' and a.status in ('active', 'pending')
       and h.status = 'active' and coalesce(r.userId, a.userId, h.userId) = ?
     group by r.id
     order by r.createdAt desc, r.id desc`,
  ).bind(userId).all<PendingApprovalRow>();

  return results.map(row => {
    const pending = row.pending?.split(",") ?? [];
    const requested = row.requested?.split(/\s+/).filter(Boolean) ?? pending;
    return {
      approval_id: row.approvalId,
      agent_id: row.agentId,
      agent_name: row.agentName,
      capabilities: pending.filter(capability => requested.includes(capability)),
      expires_in: row.expiresIn,
    };
  });
}

export async function handleAgentApprovalRequests(
  request: Request,
  db: D1Database,
  getUserId: () => Promise<string | undefined>,
) {
  const path = new URL(request.url).pathname;
  if (path === "/api/auth/agent/pending-approvals" && request.method === "GET") {
    const userId = await getUserId();
    if (!userId) return Response.json({ message: "Entre na sua conta para consultar os pedidos." }, { status: 401 });
    return Response.json({ requests: await listPendingAgentApprovals(db, userId) }, {
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (path !== "/api/auth/agent/approve-capability" || request.method !== "POST") return;

  const input = z.object({ approval_id: z.string(), capabilities: z.unknown().optional() })
    .safeParse(await request.clone().json().catch(() => null));
  if (!input.success) return;

  const userId = await getUserId();
  if (!userId) return Response.json({ message: "Entre na sua conta para revisar o pedido." }, { status: 401 });
  const approvals = await listPendingAgentApprovals(db, userId);
  const pending = approvals.find(approval => approval.approval_id === input.data.approval_id);
  if (!pending) return Response.json({ message: "O pedido expirou ou já foi resolvido." }, { status: 404 });
  const capabilities = z.array(z.string()).min(1).safeParse(input.data.capabilities);
  if (!capabilities.success || !capabilities.data.every(capability => pending.capabilities.includes(capability))) {
    return Response.json({ message: "Selecione as permissões disponíveis neste pedido." }, { status: 400 });
  }
}

export async function guardAgentRoute(request: Request): Promise<Response | undefined> {
  const path = new URL(request.url).pathname.slice("/api/auth".length).replace(/\/+$/, "");
  if (!/^\/(agent(?:\/|-configuration)|host\/|capability\/)/.test(path)) return;
  if (!agentPaths.has(path) && path !== "/agent-configuration") return Response.json({ message: "Rota indisponível." }, { status: 404 });

  // Hosts are enrolled with a local public key and request explicit grants.
  if (path === "/host/create" && request.method === "POST") {
    const body = z.object({
      jwks_url: z.unknown().optional(),
      default_capabilities: z.array(z.string()).optional(),
    }).safeParse(await request.clone().json().catch(() => null));
    if (!body.success || body.data.jwks_url || body.data.default_capabilities?.length) {
      return Response.json({ message: "Cadastre a chave do dispositivo e aprove as permissões separadamente." }, { status: 400 });
    }
  }

  // Reject remote key discovery before handing untrusted requests to the plugin.
  if (path === "/agent/register" || path === "/agent/request-capability") {
    const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (token) {
      try {
        const claims = decodeJwt(token);
        if (claims.agent_jwks_url || claims.host_jwks_url) {
          return Response.json({ message: "Use chaves públicas locais." }, { status: 400 });
        }
      } catch {
        return Response.json({ message: "Token de agente inválido." }, { status: 401 });
      }
    }
  }
}
