import { agentAuth, type AgentAuthOptions } from "@better-auth/agent-auth";
import { APIError } from "better-auth/api";
import { decodeJwt } from "jose";
import { z } from "zod";
import type { AuthenticatedUser } from "../adapters/types.ts";
import { savePayableSchema, competenciaSchema } from "../../shared/domain.ts";

const expense = z.object({ description: z.string().trim().min(1).max(120) });
const pendingBill = savePayableSchema.omit({ paidOn: true, emoji: true }).extend({
  purchasedOn: z.string().nullable().optional(),
  note: z.string().max(500).optional(),
});
const agentInputs = {
  list_payables: z.object({ month: competenciaSchema.optional() }),
  classify_expense: expense,
  create_payable: pendingBill,
};

const capabilities = [
  { name: "list_payables", description: "Listar suas contas a pagar por mês de vencimento.", input: z.toJSONSchema(agentInputs.list_payables) },
  { name: "classify_expense", description: "Sugerir emoji e categoria para uma descrição usando Gemini Decision 1.", input: z.toJSONSchema(expense) },
  { name: "create_payable", description: "Registrar uma conta pendente, sem efetuar ou marcar pagamento.", input: z.toJSONSchema(pendingBill) },
] satisfies NonNullable<AgentAuthOptions["capabilities"]>;

export type AgentApi = (user: AuthenticatedUser, path: string, body?: object) => Promise<Response>;

export function dindinAgentAuth(callApi: AgentApi) {
  return agentAuth({
    providerName: "dindin",
    providerDescription: "Acesso delegado às contas a pagar da sua conta no dindin.",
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
      if (!Object.hasOwn(agentInputs, capability)) throw new APIError("FORBIDDEN");
      const input = agentInputs[capability as keyof typeof agentInputs].safeParse(args ?? {});
      if (!input.success) throw new APIError("BAD_REQUEST", { message: "Dados inválidos." });
      let response: Response;
      switch (capability) {
        case "list_payables": {
          const { month } = agentInputs.list_payables.parse(input.data);
          response = await callApi(owner, month ? `/api/payables?month=${month}` : "/api/payables");
          break;
        }
        case "classify_expense":
          response = await callApi(owner, "/api/expense-classification", input.data);
          break;
        case "create_payable":
          response = await callApi(owner, "/api/payables", {
            note: "", purchasedOn: null, ...input.data, paidOn: null,
          });
          break;
        default:
          throw new APIError("FORBIDDEN");
      }
      if (response.ok) return response.json();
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
