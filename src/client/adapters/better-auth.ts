import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";
import { z } from "zod";
import {
  AUTH_COOKIE_SESSION_PREFIX,
  AuthClientError,
  type AuthAdapterClient,
  type AuthCapabilities,
  type AuthSession,
} from "./auth.ts";

const capabilitiesSchema = z.object({
  passkey: z.boolean(),
  passkeyOnly: z.boolean().optional(),
  agentAuth: z.boolean().optional(),
  mcp: z.boolean().optional(),
  google: z.boolean(),
  passwordReset: z.boolean(),
  signUp: z.boolean(),
});
const unavailable: AuthCapabilities = { passkey: false, google: false, passwordReset: false, signUp: false };

function mapSession(data: { session: { id: string }; user: { id: string; email: string; name: string } } | null): AuthSession | null {
  if (!data) return null;
  return {
    accessToken: AUTH_COOKIE_SESSION_PREFIX + data.session.id,
    user: { id: data.user.id, email: data.user.email, displayName: data.user.name },
  };
}

interface AuthFailure {
  code?: string;
  status?: number;
}

function check(error: AuthFailure | null, fallback: string) {
  if (!error) return;
  if (error.status === 503) {
    throw new AuthClientError("NOT_CONFIGURED", "Autenticação ainda não configurada neste ambiente.");
  }
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      throw new AuthClientError("INVALID_CREDENTIALS", "E-mail ou senha incorretos.");
    case "EMAIL_NOT_VERIFIED":
      throw new AuthClientError("UNKNOWN", "Confirme seu e-mail antes de entrar.");
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      throw new AuthClientError("EMAIL_ALREADY_IN_USE", "Este e-mail já está cadastrado.");
    default:
      throw new AuthClientError("UNKNOWN", fallback);
  }
}

export function createBetterAuthClient(): AuthAdapterClient {
  const client = createAuthClient({
    basePath: "/api/auth",
    plugins: [passkeyClient()],
    sessionOptions: { refetchInterval: 60 * 60 },
  });
  const recoveryUrl = () => new URL(window.location.href);

  async function getSession() {
    const result = await client.getSession({
      fetchOptions: {
        retry: {
          type: "linear", attempts: 1, delay: 500,
          shouldRetry: response => !response || response.status >= 500,
        },
      },
    });
    return result.error ? null : mapSession(result.data);
  }

  async function requireSession() {
    const session = await getSession();
    if (!session) throw new AuthClientError("UNKNOWN", "Não foi possível iniciar sua sessão. Tente novamente.");
    return session;
  }

  return {
    async getCapabilities() {
      try {
        const response = await fetch("/api/auth/config");
        if (!response.ok) return unavailable;
        return capabilitiesSchema.parse(await response.json());
      } catch {
        return null;
      }
    },
    getSession,
    async signUpWithEmail({ name, email, password }) {
      const result = await client.signUp.email({ name, email, password, callbackURL: "/" });
      check(result.error, "Não foi possível criar a conta.");
      return result.data?.token ? requireSession() : null;
    },
    async signInWithEmail({ email, password }) {
      const result = await client.signIn.email({ email, password });
      check(result.error, "Não foi possível entrar com e-mail e senha.");
      return requireSession();
    },
    async signInWithGoogle() {
      const result = await client.signIn.social({ provider: "google", callbackURL: "/" });
      check(result.error, "Não foi possível entrar com Google.");
      return null;
    },
    async signInWithPasskey() {
      const result = await client.signIn.passkey();
      check(result.error, "Não foi possível entrar com a passkey. Confira a chave no seu dispositivo.");
      return requireSession();
    },
    async registerInvitedPasskey(token) {
      const response = await fetch("/api/auth/passkey-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        throw new AuthClientError("UNKNOWN", "O convite está inválido, expirado ou já foi usado.");
      }
      const result = await client.passkey.addPasskey({ context: "invite", createSession: true });
      check(result.error, "Não foi possível cadastrar a passkey.");
      return requireSession();
    },
    passkeys: {
      async list() {
        const result = await client.passkey.listUserPasskeys();
        check(result.error, "Não foi possível carregar suas passkeys.");
        return (result.data ?? []).map(({ id, name }) => ({ id, name }));
      },
      async add() {
        const result = await client.passkey.addPasskey({ name: "Chave do dindin" });
        check(result.error, "Não foi possível cadastrar a passkey.");
      },
      async remove(id) {
        const result = await client.passkey.deletePasskey({ id });
        check(result.error, "Não foi possível remover a passkey.");
      },
    },
    async requestPasswordReset(email) {
      const redirectTo = new URL("/", window.location.origin);
      redirectTo.searchParams.set("recovery", "true");
      const result = await client.requestPasswordReset({ email, redirectTo: redirectTo.href });
      check(result.error, "Não foi possível enviar o link de recuperação.");
    },
    async updatePassword(newPassword) {
      const url = recoveryUrl();
      const token = url.searchParams.get("token");
      if (!token) throw new AuthClientError("UNKNOWN", "O link de recuperação é inválido ou expirou.");
      const result = await client.resetPassword({ newPassword, token });
      check(result.error, "Não foi possível redefinir a senha. Confira o link e tente novamente.");
      for (const parameter of ["token", "recovery", "error"]) url.searchParams.delete(parameter);
      window.history.replaceState(null, "", url);
    },
    async signOut() {
      const result = await client.signOut();
      check(result.error, "Não foi possível sair da conta. Tente novamente.");
    },
    onAuthStateChange(listener) {
      let lastSession: string | null | undefined;
      return client.useSession.subscribe(({ data, error, isPending }) => {
        if (isPending || error || recoveryUrl().searchParams.has("recovery")) return;
        const session = mapSession(data);
        const current = session?.accessToken ?? null;
        if (current !== lastSession) {
          lastSession = current;
          listener(session);
        }
      });
    },
    onPasswordRecovery(callback) {
      if (recoveryUrl().searchParams.has("recovery")) callback();
      return () => {};
    },
  };
}
