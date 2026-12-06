import type { HealthResponse } from "../../shared/index.ts";
import { healthResponseSchema } from "../../shared/index.ts";

export interface ApiClient {
  getHealth(): Promise<HealthResponse>;
}

export class ApiClientError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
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

function createApiClientFromTransport(
  transport: Transport,
  getAccessToken?: () => string | null,
): ApiClient {
  async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
    const token = getAccessToken ? getAccessToken() : null;
    const response = await transport(path, {
      ...init,
      headers: buildHeaders(init?.headers, token),
    });

    if (!response.ok) {
      throw new ApiClientError(
        `Falha na requisição para ${path} (${response.status}).`,
        response.status,
      );
    }

    return response.json();
  }

  return {
    async getHealth(): Promise<HealthResponse> {
      const payload = await requestJson("/api/health", { method: "GET" });
      return healthResponseSchema.parse(payload);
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
