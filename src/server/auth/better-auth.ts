import { passkey } from "@better-auth/passkey";
import { compare } from "bcryptjs";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { dindinAgentAuth, type AgentApi } from "./agents.ts";

export interface BetterAuthConfig {
  database: BetterAuthOptions["database"];
  agentApi?: AgentApi;
  secondaryStorage?: BetterAuthOptions["secondaryStorage"];
  baseURL: string;
  secret: string;
  allowedEmails?: readonly string[];
  disableSignUp: boolean;
  google?: { clientId: string; clientSecret: string };
  sendEmail?: (to: string, subject: string, url: string) => Promise<void>;
  ipAddressHeaders?: string[];
  runInBackground?: (promise: Promise<unknown>) => void;
}

export function createDindinAuth(config: BetterAuthConfig) {
  const site = new URL(config.baseURL);
  const allowedEmails = new Set(config.allowedEmails?.map(email => email.trim().toLowerCase()));
  const sendEmail = config.sendEmail;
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
    ...(config.secondaryStorage ? { secondaryStorage: config.secondaryStorage, session: { storeSessionInDatabase: true } } : {}),
    advanced: {
      database: { generateId: "uuid" },
      ...(config.ipAddressHeaders ? { ipAddress: { ipAddressHeaders: config.ipAddressHeaders } } : {}),
      ...(config.runInBackground ? { backgroundTasks: { handler: config.runInBackground } } : {}),
    },
    emailAndPassword: {
      enabled: true,
      disableSignUp: config.disableSignUp || !sendEmail,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => /^\$2[aby]\$/.test(hash)
          ? compare(password, hash)
          : verifyPassword({ hash, password }),
      },
      ...(sendEmail ? {
        sendResetPassword: ({ user, url }) => sendEmail(user.email, "Redefina sua senha do dindin", url),
      } : {}),
    },
    emailVerification: sendEmail ? {
      sendOnSignUp: true,
      sendVerificationEmail: ({ user, url }) => sendEmail(user.email, "Confirme seu e-mail no dindin", url),
    } : undefined,
    socialProviders: config.google ? {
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
    }), ...(config.agentApi ? [dindinAgentAuth(config.agentApi)] : [])],
  });
}

export type DindinAuth = ReturnType<typeof createDindinAuth>;
