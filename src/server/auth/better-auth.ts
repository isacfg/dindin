import { passkey } from "@better-auth/passkey";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError, freshSessionMiddleware } from "better-auth/api";
import { dindinAgentAuth, type AgentApi } from "./agents.ts";
import { inviteContext, type PasskeyInvites } from "./passkey-invites.ts";

export interface BetterAuthConfig {
  database: BetterAuthOptions["database"];
  agentApi?: AgentApi;
  secondaryStorage?: BetterAuthOptions["secondaryStorage"];
  baseURL: string;
  secret: string;
  allowedEmails?: readonly string[];
  disableSignUp: boolean;
  passkeyInvites?: PasskeyInvites;
  google?: { clientId: string; clientSecret: string };
  sendEmail?: (to: string, subject: string, url: string) => Promise<void>;
  ipAddressHeaders?: string[];
  runInBackground?: (promise: Promise<unknown>) => void;
}

const dayInSeconds = 24 * 60 * 60;

export function createDindinAuth(config: BetterAuthConfig) {
  const site = new URL(config.baseURL);
  const allowedEmails = new Set(config.allowedEmails?.map(email => email.trim().toLowerCase()));
  const invites = config.passkeyInvites;
  const sendEmail = invites ? undefined : config.sendEmail;
  const requireAllowedEmail = (email: string) => {
    if (allowedEmails.size && !allowedEmails.has(email.trim().toLowerCase())) {
      throw new APIError("FORBIDDEN", { message: "Acesso restrito às contas autorizadas." });
    }
  };
  return betterAuth({
    appName: "dindin",
    baseURL: site.origin,
    basePath: "/api/auth",
    secret: config.secret,
    database: config.database,
    secondaryStorage: config.secondaryStorage,
    session: {
      expiresIn: 30 * dayInSeconds,
      updateAge: dayInSeconds,
      storeSessionInDatabase: Boolean(config.secondaryStorage),
    },
    advanced: {
      database: { generateId: "uuid" },
      ...(config.ipAddressHeaders ? { ipAddress: { ipAddressHeaders: config.ipAddressHeaders } } : {}),
      ...(config.runInBackground ? { backgroundTasks: { handler: config.runInBackground } } : {}),
    },
    emailAndPassword: {
      enabled: !invites,
      disableSignUp: config.disableSignUp || !sendEmail,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      ...(sendEmail ? {
        sendResetPassword: ({ user, url }) => sendEmail(user.email, "Redefina sua senha do dindin", url),
      } : {}),
    },
    emailVerification: sendEmail ? {
      sendOnSignUp: true,
      sendVerificationEmail: ({ user, url }) => sendEmail(user.email, "Confirme seu e-mail no dindin", url),
    } : undefined,
    socialProviders: !invites && config.google ? {
      google: { ...config.google, disableSignUp: config.disableSignUp },
    } : {},
    databaseHooks: {
      session: {
        create: {
          before: async (session, context) => {
            if (!allowedEmails.size) return;
            const user = await context?.context.internalAdapter.findUserById(session.userId);
            requireAllowedEmail(user?.email ?? "");
          },
        },
      },
      user: {
        create: {
          before: async (user) => {
            requireAllowedEmail(user.email);
          },
        },
      },
    },
    rateLimit: { enabled: true, storage: "database" },
    plugins: [passkey({
      rpID: site.hostname,
      rpName: "dindin",
      origin: site.origin,
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      registration: invites ? {
        requireSession: false,
        async resolveUser({ ctx, context }) {
          if (context !== inviteContext) throw new APIError("UNAUTHORIZED", { message: "Cadastre a primeira passkey com um convite." });
          const email = await invites.getInvite(invites.getToken(ctx.headers));
          return { id: email, name: email };
        },
        async afterVerification({ ctx, user, context }) {
          if (context !== inviteContext) {
            await freshSessionMiddleware(ctx);
            return;
          }
          const token = invites.getToken(ctx.headers);
          const email = await invites.getInvite(token);
          if (email !== user.id) throw new APIError("FORBIDDEN", { message: "Convite inválido para este cadastro." });
          await invites.getInvite(token, true);
          const { internalAdapter } = ctx.context;
          const existing = await internalAdapter.findUserByEmail(email);
          const target = existing?.user ?? await internalAdapter.createUser(
            { email, name: email.split("@")[0] ?? email, emailVerified: true },
            { method: "passkey-invite" },
          );
          return { userId: target.id };
        },
      } : undefined,
    }), ...(config.agentApi ? [dindinAgentAuth(config.agentApi)] : [])],
  });
}

export type DindinAuth = ReturnType<typeof createDindinAuth>;
