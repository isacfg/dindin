import { hash } from "bcryptjs";
import { memoryAdapter } from "better-auth/adapters/memory";
import { exportJWK, generateKeyPair, jwtVerify } from "jose";
import { expect, it } from "vitest";
import { createDindinAuth } from "./better-auth.ts";
import { createSupabaseTokenSigner } from "./supabase-token.ts";

it("autentica uma senha migrada e preserva o UUID no token do Supabase", async () => {
  const id = crypto.randomUUID();
  const email = "pessoa@example.test";
  const password = "Senha-de-teste-123";
  const now = new Date();
  const origin = "http://localhost:5173";
  const auth = createDindinAuth({
    baseURL: origin,
    secret: "segredo-de-teste-com-mais-de-32-caracteres",
    disableSignUp: true,
    allowedEmails: [email],
    database: memoryAdapter({
      user: [{ id, name: "Pessoa", email, emailVerified: true, createdAt: now, updatedAt: now }],
      account: [{
        id: crypto.randomUUID(), accountId: id, userId: id, providerId: "credential",
        password: await hash(password, 4), createdAt: now, updatedAt: now,
      }],
      session: [], passkey: [], verification: [], rateLimit: [],
    }),
  });
  const response = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, "X-Forwarded-For": "127.0.0.1" },
    body: JSON.stringify({ email, password }),
  }));
  expect(response.status).toBe(200);

  const cookie = response.headers.getSetCookie().map(value => value.split(";", 1)[0]).join("; ");
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  expect(session?.user.id).toBe(id);

  const keys = await generateKeyPair("ES256", { extractable: true });
  const jwk = await exportJWK(keys.privateKey);
  const sign = createSupabaseTokenSigner("https://fixture.supabase.co", JSON.stringify({ ...jwk, kid: "fixture-key" }));
  const { payload } = await jwtVerify(await sign(id), keys.publicKey, {
    audience: "authenticated",
    issuer: "https://fixture.supabase.co/auth/v1",
  });
  expect(payload).toMatchObject({ sub: id, role: "authenticated" });
});
