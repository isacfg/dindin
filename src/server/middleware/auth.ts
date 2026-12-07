import { createMiddleware } from "hono/factory";
import type { AppBindings } from "../app.ts";

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

/**
 * Middleware de autenticação Bearer (ADR-0001).
 * Valida o JWT via AuthAdapter e injeta `user` e `accessToken` no contexto.
 */
export const requireAuth = createMiddleware<AppBindings>(async (c, next) => {
  const token = extractBearerToken(c.req.header("Authorization"));
  if (!token) {
    return c.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Sessão inválida ou expirada.",
        },
      },
      401,
    );
  }

  const authAdapter = c.get("authAdapter");
  const user = await authAdapter.verifyToken(token);
  if (!user) {
    return c.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Sessão inválida ou expirada.",
        },
      },
      401,
    );
  }

  const allowedEmails = c.get("allowedEmails");
  if (
    allowedEmails !== null &&
    !allowedEmails.has(user.email.trim().toLowerCase())
  ) {
    return c.json(
      {
        error: {
          code: "ACCESS_RESTRICTED",
          message: "Acesso restrito às contas autorizadas deste aplicativo.",
        },
      },
      403,
    );
  }

  c.set("user", user);
  c.set("accessToken", token);
  await next();
});
