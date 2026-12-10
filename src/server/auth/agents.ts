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
    approvalMethods: [],
    allowDynamicHostRegistration: false,
    defaultHostCapabilities: capabilities.map(capability => capability.name),
    agentSessionTTL: 0,
    agentMaxLifetime: 0,
    jtiCacheStorage: "secondary-storage",
    jwksCacheStorage: "secondary-storage",
    capabilities,
    async onExecute({ capability, arguments: args, agentSession }) {
      if (agentSession.type !== "delegated" || !agentSession.user ||
          agentSession.host?.status !== "active" || agentSession.host.userId !== agentSession.user.id) {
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
  "/agent/register", "/agent/list", "/agent/get", "/agent/revoke",
  "/agent/request-capability", "/agent/status",
  "/host/create", "/host/enroll", "/host/list", "/host/revoke",
  "/capability/list", "/capability/describe", "/capability/execute",
]);

export async function guardAgentRoute(request: Request): Promise<Response | undefined> {
  const path = new URL(request.url).pathname.slice("/api/auth".length).replace(/\/+$/, "");
  if (!/^\/(agent(?:\/|-configuration)|host\/|capability\/)/.test(path)) return;
  if (!agentPaths.has(path) && path !== "/agent-configuration") return Response.json({ message: "Rota indisponível." }, { status: 404 });

  // The authenticated account delegates the complete catalog to its device.
  if (path === "/host/create" && request.method === "POST") {
    const body = z.object({
      jwks_url: z.unknown().optional(),
      default_capabilities: z.array(z.string()).optional(),
    }).safeParse(await request.clone().json().catch(() => null));
    if (!body.success || body.data.jwks_url || body.data.default_capabilities !== undefined) {
      return Response.json({ message: "O pareamento usa uma chave local e concede acesso ao catálogo do DinDin." }, { status: 400 });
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

export async function useHostCapabilities(request: Request): Promise<Request> {
  if (request.method !== "POST" || new URL(request.url).pathname.replace(/\/+$/, "") !== "/api/auth/agent/register") {
    return request;
  }

  const body = z.record(z.string(), z.unknown()).safeParse(await request.clone().json().catch(() => null));
  if (!body.success) return request;
  delete body.data.capabilities;
  delete body.data.force_approval;
  const headers = new Headers(request.headers);
  headers.delete("Content-Length");
  return new Request(request, { headers, body: JSON.stringify(body.data) });
}
