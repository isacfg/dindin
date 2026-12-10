import { APIError } from "better-auth/api";
import { z } from "zod";

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const claim = "dindin-passkey-invite";
export const inviteContext = "invite";

function invalidInvite() {
  return new APIError("FORBIDDEN", { message: "Convite inválido, expirado ou já utilizado." });
}

export function createPasskeyInvites(db: D1Database, allowedEmails: readonly string[], origin: string) {
  const allowed = new Set(allowedEmails.map(email => email.toLowerCase()));
  const secure = new URL(origin).protocol === "https:";
  const cookieName = secure ? `__Secure-${claim}` : claim;

  async function getInvite(token: string | undefined, consume = false) {
    const parsed = tokenSchema.safeParse(token);
    if (!parsed.success) throw invalidInvite();

    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parsed.data));
    const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
    const filter = `token_hash = ? and expires_at > unixepoch()
      and email in (select value from json_each(?))
      and not exists (select 1 from passkey join "user" on "user".id = passkey."userId"
        where "user".email = passkey_invites.email)`;
    const sql = consume
      ? `delete from passkey_invites where ${filter} returning email`
      : `select email from passkey_invites where ${filter}`;
    const email = await db.prepare(sql).bind(hash, JSON.stringify([...allowed])).first<string>("email");
    if (!email) throw invalidInvite();
    return email;
  }

  function getToken(headers?: Headers) {
    const cookie = headers?.get("Cookie")?.split(";").map(part => part.trim())
      .find(part => part.startsWith(`${cookieName}=`));
    return cookie?.slice(cookieName.length + 1);
  }

  return {
    getInvite,
    getToken,
    async start(request: Request) {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      if (request.headers.get("Origin") !== origin) return new Response(null, { status: 403 });
      const body = z.object({ token: tokenSchema }).safeParse(await request.json().catch(() => null));
      if (!body.success) return Response.json({ message: "Convite inválido." }, { status: 400 });

      try {
        await getInvite(body.data.token);
      } catch (error) {
        if (!(error instanceof APIError)) throw error;
        return Response.json({ message: error.message }, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": `${cookieName}=${body.data.token}; Path=/api/auth/passkey; HttpOnly; SameSite=Strict; Max-Age=600${secure ? "; Secure" : ""}`,
        },
      });
    },
  };
}

export type PasskeyInvites = ReturnType<typeof createPasskeyInvites>;
