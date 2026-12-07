import {
  copyPreviousIncomeResponseSchema,
  createEntryResponseSchema,
  deleteEntryResponseSchema,
  healthResponseSchema,
  meResponseSchema,
  monthSummaryResponseSchema,
  profileResponseSchema,
  updateEntryResponseSchema,
  type Competencia,
  type CopyPreviousIncomeResponse,
  type CreateEntryRequest,
  type Entry,
  type HealthResponse,
  type MeResponse,
  type MonthSummaryResponse,
  type Profile,
  type UpdateEntryRequest,
  type UpdateProfileRequest,
} from "../../shared/index.ts";

export interface ApiClient {
  getHealth(): Promise<HealthResponse>;
  onboarding(token: string, displayName?: string): Promise<MeResponse>;
  getMe(token: string): Promise<MeResponse>;
  getProfile(token: string): Promise<Profile>;
  updateProfile(token: string, patch: UpdateProfileRequest): Promise<Profile>;
  getMonthSummary(
    token: string,
    competencia: Competencia,
  ): Promise<MonthSummaryResponse>;
  createEntry(token: string, payload: CreateEntryRequest): Promise<Entry>;
  updateEntry(
    token: string,
    entryId: string,
    patch: UpdateEntryRequest,
  ): Promise<Entry>;
  deleteEntry(token: string, entryId: string): Promise<string>;
  copyPreviousIncome(
    token: string,
    competencia: Competencia,
  ): Promise<CopyPreviousIncomeResponse>;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export interface HttpApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getAccessToken?: () => string | null;
}

export interface AppRequestTarget {
  request(input: string, init?: RequestInit): Response | Promise<Response>;
}

type Transport = (path: string, init?: RequestInit) => Promise<Response>;

function buildHeaders(
  initHeaders: HeadersInit | undefined,
  accessToken: string | null | undefined,
): Headers {
  const headers = new Headers(initHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  return headers;
}

async function readErrorDetails(
  response: Response,
  path: string,
): Promise<{ message: string; code?: string }> {
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string };
    };
    if (body?.error?.message) {
      return {
        message: body.error.message,
        code: body.error.code,
      };
    }
  } catch {
    // Corpo não-JSON; usa mensagem padrão.
  }

  return {
    message: `Falha na requisição para ${path} (${response.status}).`,
  };
}

function createApiClientFromTransport(
  transport: Transport,
  getAccessToken?: () => string | null,
): ApiClient {
  async function requestJson(
    path: string,
    init?: RequestInit,
    explicitToken?: string,
  ): Promise<unknown> {
    const token = explicitToken ?? (getAccessToken ? getAccessToken() : null);
    const response = await transport(path, {
      ...init,
      headers: buildHeaders(init?.headers, token),
    });

    if (!response.ok) {
      const details = await readErrorDetails(response, path);
      throw new ApiClientError(details.message, response.status, details.code);
    }

    return response.json();
  }

  return {
    async getHealth(): Promise<HealthResponse> {
      const payload = await requestJson("/api/health", { method: "GET" });
      return healthResponseSchema.parse(payload);
    },

    async onboarding(token: string, displayName?: string): Promise<MeResponse> {
      const payload = await requestJson(
        "/api/onboarding",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            displayName !== undefined ? { displayName } : {},
          ),
        },
        token,
      );
      return meResponseSchema.parse(payload);
    },

    async getMe(token: string): Promise<MeResponse> {
      const payload = await requestJson("/api/me", { method: "GET" }, token);
      return meResponseSchema.parse(payload);
    },

    async getProfile(token: string): Promise<Profile> {
      const payload = await requestJson(
        "/api/profile",
        { method: "GET" },
        token,
      );
      return profileResponseSchema.parse(payload).profile;
    },

    async updateProfile(
      token: string,
      patch: UpdateProfileRequest,
    ): Promise<Profile> {
      const payload = await requestJson(
        "/api/profile",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        },
        token,
      );
      return profileResponseSchema.parse(payload).profile;
    },

    async getMonthSummary(
      token: string,
      competencia: Competencia,
    ): Promise<MonthSummaryResponse> {
      const payload = await requestJson(
        `/api/months/${encodeURIComponent(competencia)}`,
        { method: "GET" },
        token,
      );
      return monthSummaryResponseSchema.parse(payload);
    },

    async createEntry(
      token: string,
      input: CreateEntryRequest,
    ): Promise<Entry> {
      const payload = await requestJson(
        "/api/entries",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        token,
      );
      return createEntryResponseSchema.parse(payload).entry;
    },

    async updateEntry(
      token: string,
      entryId: string,
      patch: UpdateEntryRequest,
    ): Promise<Entry> {
      const payload = await requestJson(
        `/api/entries/${encodeURIComponent(entryId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        },
        token,
      );
      return updateEntryResponseSchema.parse(payload).entry;
    },

    async deleteEntry(token: string, entryId: string): Promise<string> {
      const payload = await requestJson(
        `/api/entries/${encodeURIComponent(entryId)}`,
        {
          method: "DELETE",
        },
        token,
      );
      return deleteEntryResponseSchema.parse(payload).deletedEntryId;
    },

    async copyPreviousIncome(
      token: string,
      competencia: Competencia,
    ): Promise<CopyPreviousIncomeResponse> {
      const payload = await requestJson(
        `/api/months/${encodeURIComponent(competencia)}/copy-previous-income`,
        {
          method: "POST",
        },
        token,
      );
      return copyPreviousIncomeResponseSchema.parse(payload);
    },
  };
}

export function createHttpApiClient(
  options: HttpApiClientOptions = {},
): ApiClient {
  const baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);

  return createApiClientFromTransport(
    (path, init) => fetchImpl(`${baseUrl}${path}`, init),
    options.getAccessToken,
  );
}

/**
 * Adapter para testes na Seam 2: conecta o cliente React diretamente à instância
 * Hono via `app.request()`, sem subir servidor HTTP real.
 */
export function createAppRequestApiClient(app: AppRequestTarget): ApiClient {
  return createApiClientFromTransport(async (path, init) =>
    app.request(path, init),
  );
}
