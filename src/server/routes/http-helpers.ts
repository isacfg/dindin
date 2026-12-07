import type { z } from "zod";

export function errorResponse(
  code: string,
  message: string,
): { error: { code: string; message: string } } {
  return { error: { code, message } };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  options?: { fallbackMessage?: string; allowEmpty?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  let json: unknown;
  if (options?.allowEmpty) {
    const rawText = await request.text();
    if (!rawText.trim()) {
      json = {};
    } else {
      try {
        json = JSON.parse(rawText);
      } catch {
        return { ok: false, message: "Corpo JSON inválido." };
      }
    }
  } else {
    try {
      json = await request.json();
    } catch {
      return { ok: false, message: "Corpo JSON inválido." };
    }
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        options?.fallbackMessage ??
        "Dados inválidos.",
    };
  }

  return { ok: true, data: parsed.data };
}
