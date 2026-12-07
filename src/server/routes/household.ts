import { Hono } from "hono";
import {
  createHouseholdRequestSchema,
  joinHouseholdRequestSchema,
  type HouseholdResponse,
  type LeaveHouseholdResponse,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

const INVITE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const INVITE_CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;

function generateInviteCode(): string {
  const bytes = new Uint8Array(INVITE_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const byte of bytes) {
    code += INVITE_CODE_ALPHABET[byte % INVITE_CODE_ALPHABET.length];
  }
  return code;
}

export function createHouseholdRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/household", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));

    const household = await storage.getHouseholdForUser(user.id);
    const payload: HouseholdResponse = { household };
    return c.json(payload, 200);
  });

  router.post("/household", requireAuth, async (c) => {
    const parsed = await parseJsonBody(
      c.req.raw,
      createHouseholdRequestSchema,
      {
        allowEmpty: true,
        fallbackMessage: "Dados do espaço do casal inválidos.",
      },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const existing = await storage.getHouseholdForUser(user.id);
    if (existing) {
      return c.json(
        errorResponse(
          "ALREADY_IN_HOUSEHOLD",
          "Você já participa de um espaço do casal.",
        ),
        409,
      );
    }

    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      try {
        const household = await storage.createHousehold(
          user.id,
          parsed.data.name,
          generateInviteCode(),
          now,
        );
        const payload: HouseholdResponse = { household };
        return c.json(payload, 201);
      } catch (error) {
        if (error instanceof Error && error.message === "ALREADY_IN_HOUSEHOLD") {
          return c.json(
            errorResponse(
              "ALREADY_IN_HOUSEHOLD",
              "Você já participa de um espaço do casal.",
            ),
            409,
          );
        }
        if (
          error instanceof Error &&
          error.message === "INVITE_CODE_CONFLICT" &&
          attempt < MAX_CODE_ATTEMPTS - 1
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new Error("Não foi possível gerar um código de convite único.");
  });

  router.post("/household/join", requireAuth, async (c) => {
    const parsed = await parseJsonBody(c.req.raw, joinHouseholdRequestSchema, {
      fallbackMessage: "Código de convite inválido.",
    });
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const result = await storage.joinHouseholdByCode(
      user.id,
      parsed.data.inviteCode,
      now,
    );

    if (result.status === "already_member") {
      return c.json(
        errorResponse(
          "ALREADY_IN_HOUSEHOLD",
          "Você já participa de um espaço do casal.",
        ),
        409,
      );
    }
    if (result.status === "not_found") {
      return c.json(
        errorResponse(
          "HOUSEHOLD_NOT_FOUND",
          "Código de convite não encontrado.",
        ),
        404,
      );
    }
    if (result.status !== "joined") {
      return c.json(
        errorResponse(
          "HOUSEHOLD_FULL",
          "Este espaço do casal já atingiu o limite de 2 pessoas.",
        ),
        409,
      );
    }

    const payload: HouseholdResponse = { household: result.household };
    return c.json(payload, 200);
  });

  router.delete("/household/leave", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));

    const left = await storage.leaveHousehold(user.id);
    const payload: LeaveHouseholdResponse = { left };
    return c.json(payload, 200);
  });

  return router;
}
