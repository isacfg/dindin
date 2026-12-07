import { describe, expect, it } from "vitest";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

describe("Seam 1 · Trava de Acesso Privado (ALLOWED_EMAILS / UC-12)", () => {
  it("permite acesso (200/201) para e-mails autorizados ignorando caixa e espaços extras", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();

    authAdapter.registerToken("token-ryan", {
      id: "user-ryan",
      email: "  RYAN@DINDIN.APP ",
      displayName: "Ryan",
    });
    authAdapter.registerToken("token-parceira", {
      id: "user-parceira",
      email: "namorada@dindin.app",
      displayName: "Parceira",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      allowedEmails: ["ryan@dindin.app", "  Namorada@DinDin.App  "],
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-ryan" },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as {
      user: { email: string };
      categories: Array<{ id: string }>;
    };
    expect(meBody.user.email).toBe("  RYAN@DINDIN.APP ");

    const monthRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-parceira" },
    });
    expect(monthRes.status).toBe(200);

    const entryRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ryan",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 500000,
        occurredOn: "2026-12-05",
        description: "Salário",
      }),
    });
    expect(entryRes.status).toBe(201);
  });

  it("bloqueia com 403 ACCESS_RESTRICTED usuário autenticado fora da allowlist em todas as rotas protegidas", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();

    authAdapter.registerToken("token-intruso", {
      id: "user-intruso",
      email: "intruso@externo.com",
      displayName: "Intruso",
    });

    const app = createApp({
      authAdapter,
      storageAdapter,
      allowedEmails: ["ryan@dindin.app", "namorada@dindin.app"],
      now: () => new Date("2026-12-06T12:00:00.000Z"),
    });

    const expectedBody = {
      error: {
        code: "ACCESS_RESTRICTED",
        message: "Acesso restrito às contas autorizadas deste aplicativo.",
      },
    };

    const meRes = await app.request("/api/me", {
      headers: { Authorization: "Bearer token-intruso" },
    });
    expect(meRes.status).toBe(403);
    expect(await meRes.json()).toEqual(expectedBody);

    const monthRes = await app.request("/api/months/2026-12", {
      headers: { Authorization: "Bearer token-intruso" },
    });
    expect(monthRes.status).toBe(403);
    expect(await monthRes.json()).toEqual(expectedBody);

    const entriesRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-intruso",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 10000,
        occurredOn: "2026-12-05",
        description: "Teste",
      }),
    });
    expect(entriesRes.status).toBe(403);
    expect(await entriesRes.json()).toEqual(expectedBody);

    // Rota pública continua acessível
    const healthRes = await app.request("/api/health");
    expect(healthRes.status).toBe(200);
  });

  it("mantém acesso autenticado normal quando allowedEmails não está configurado ou está vazio", async () => {
    const authAdapter = new InMemoryAuthAdapter();
    const storageAdapter = new InMemoryStorageAdapter();

    authAdapter.registerToken("token-qualquer", {
      id: "user-qualquer",
      email: "qualquer@dindin.app",
      displayName: "Qualquer",
    });

    const appWithoutList = createApp({
      authAdapter,
      storageAdapter,
    });
    const res1 = await appWithoutList.request("/api/me", {
      headers: { Authorization: "Bearer token-qualquer" },
    });
    expect(res1.status).toBe(200);

    const appWithBlankList = createApp({
      authAdapter,
      storageAdapter,
      allowedEmails: ["", "   "],
    });
    const res2 = await appWithBlankList.request("/api/me", {
      headers: { Authorization: "Bearer token-qualquer" },
    });
    expect(res2.status).toBe(200);
  });
});
