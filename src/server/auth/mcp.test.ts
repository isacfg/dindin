import { expect, it, vi } from "vitest";
import { handleDindinMcp } from "./mcp.ts";

const origin = "http://localhost:5173";

function request(method: string, params: object = {}, headers: HeadersInit = {}) {
  return new Request(`${origin}/mcp`, {
    method: "POST",
    headers: { Accept: "application/json, text/event-stream", "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

it("lista ferramentas MCP e encaminha chamadas apenas ao executor delegado", async () => {
  const execute = vi.fn(async (_request: Request) => Response.json({ data: { months: ["2026-12"] } }));
  const listing = await handleDindinMcp(request("tools/list"), origin, execute);
  expect(await listing.json()).toMatchObject({
    result: { tools: expect.arrayContaining([
      expect.objectContaining({ name: "get_month", annotations: { readOnlyHint: true, destructiveHint: false } }),
      expect.objectContaining({ name: "update_preferences", annotations: { readOnlyHint: false, destructiveHint: false } }),
    ]) },
  });
  expect(execute).not.toHaveBeenCalled();

  const noToken = await handleDindinMcp(request("tools/call", { name: "list_months" }, { Cookie: "session=ignored" }), origin, execute);
  expect(await noToken.json()).toMatchObject({ result: { isError: true } });
  expect(execute).not.toHaveBeenCalled();

  const allowed = await handleDindinMcp(request("tools/call", { name: "list_months" }, {
    Authorization: "Bearer disposable-agent-token", Cookie: "session=ignored",
  }), origin, execute);
  expect(await allowed.json()).toMatchObject({ result: { structuredContent: { result: { months: ["2026-12"] } } } });
  expect(execute).toHaveBeenCalledOnce();
  const forwarded = execute.mock.calls[0]?.[0];
  expect(forwarded?.url).toBe(`${origin}/api/auth/capability/execute`);
  expect(forwarded?.headers.get("Authorization")).toBe("Bearer disposable-agent-token");
  expect(forwarded?.headers.has("Cookie")).toBe(false);
  expect(await forwarded?.json()).toEqual({ capability: "list_months", arguments: {} });
});

it("rejeita uma origem externa e mantém a decisão de escopo no Agent Auth", async () => {
  const execute = vi.fn(async () => new Response(null, { status: 403 }));
  const blocked = await handleDindinMcp(request("tools/list", {}, { Origin: "https://invalid.example" }), origin, execute);
  expect(blocked.status).toBe(403);
  expect(execute).not.toHaveBeenCalled();

  const denied = await handleDindinMcp(request("tools/call", { name: "update_preferences", arguments: { theme: "dark" } }, {
    Authorization: "Bearer unauthorized-tool",
  }), origin, execute);
  expect(await denied.json()).toMatchObject({ result: { isError: true } });
  expect(execute).toHaveBeenCalledOnce();
});
