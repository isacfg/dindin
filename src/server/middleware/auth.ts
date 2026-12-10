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

export const requireAuth = createMiddleware<AppBindings>(async (c, next) => {
  const authenticateRequest = c.get("authenticateRequest");
  const token = extractBearerToken(c.req.header("Authorization"));
  const session = authenticateRequest
    ? await authenticateRequest(c.req.raw)
    : null;
  const user = authenticateRequest
    ? session?.user
    : token && await c.get("authAdapter")?.verifyToken(token);
  const accessToken = session?.accessToken ?? token;

  if (!user || !accessToken) {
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
  c.set("accessToken", accessToken);
  await next();
});
