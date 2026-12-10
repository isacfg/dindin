import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema, ToolSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { agentTools, getAgentTool } from "./agent-tools.ts";

const tools = Object.entries(agentTools).map(([name, tool]) => ToolSchema.parse({
  name,
  description: tool.description,
  inputSchema: { ...tool.input, type: "object" },
  annotations: { readOnlyHint: tool.readOnly, destructiveHint: name === "delete_transaction_rule" },
}));
const responseSchema = z.object({ data: z.unknown().optional(), message: z.string().optional() });

function toolError(text: string) {
  return { isError: true, content: [{ type: "text" as const, text }] };
}

export async function handleDindinMcp(
  request: Request,
  origin: string,
  execute: (request: Request) => Promise<Response>,
): Promise<Response> {
  const requestOrigin = request.headers.get("Origin");
  if (new URL(request.url).origin !== origin || (requestOrigin && requestOrigin !== origin)) {
    return Response.json({ error: "Origem não autorizada." }, { status: 403 });
  }
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }

  const server = new Server({ name: "dindin", version: "0.1.0" }, {
    capabilities: { tools: {} },
    instructions: "O catálogo é público. Cada chamada de ferramenta requer um JWT único de um agente delegado e um dispositivo pareado à conta.",
  });
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    if (!getAgentTool(params.name)) return toolError("Ferramenta desconhecida.");
    const authorization = request.headers.get("Authorization");
    if (!authorization?.match(/^Bearer\s+\S+$/i)) {
      return toolError("Conecte um agente delegado e envie um token de agente para esta chamada.");
    }

    const endpoint = new URL("/api/auth/capability/execute", origin);
    const response = await execute(new Request(endpoint, {
      method: "POST",
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: JSON.stringify({ capability: params.name, arguments: params.arguments ?? {} }),
    }));
    if (response.status === 401) return toolError("Token de agente inválido, expirado ou já utilizado.");
    if (response.status === 403) return toolError("Confira se o dispositivo continua pareado e se a ferramenta está no escopo do token.");
    const parsed = responseSchema.safeParse(await response.json().catch(() => null));
    if (!response.ok || !parsed.success || parsed.data.data === undefined) {
      return toolError(response.status < 500 && parsed.success && parsed.data.message
        ? parsed.data.message
        : "Não foi possível executar a ferramenta.");
    }

    return {
      content: [{ type: "text", text: JSON.stringify(parsed.data.data) }],
      structuredContent: { result: parsed.data.data },
    };
  });

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true, maxRequestBodySize: 64 * 1024 });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
