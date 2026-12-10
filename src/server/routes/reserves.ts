import { Hono } from "hono";
import {
  createReserveRequestSchema,
  monthOwnerScopeSchema,
  updateReserveRequestSchema,
  type DeleteReserveResponse,
  type HouseholdMember,
  type ReserveResponse,
  type ReservesListResponse,
} from "../../shared/index.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

function buildMemberLabels(
  members: readonly HouseholdMember[],
): Record<string, string> {
  if (members.length <= 1) {
    return {};
  }

  const firstNames = members.map((member) => {
    const trimmed = member.displayName.trim();
    if (!trimmed) {
      return member.role === "owner" ? "Dono" : "Parceiro(a)";
    }
    return trimmed.split(/\s+/)[0] ?? trimmed;
  });

  const labels: Record<string, string> = {};
  for (const [i, member] of members.entries()) {
    const first = firstNames[i] ?? "Parceiro(a)";
    const hasCollision = firstNames.some(
      (candidate, j) => j !== i && candidate.toLowerCase() === first.toLowerCase(),
    );
    labels[member.userId] =
      hasCollision && member.displayName.trim()
        ? member.displayName.trim()
        : first;
  }
  return labels;
}

export function createReservesRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/reserves", requireAuth, async (c) => {
    const rawOwner = c.req.query("owner") ?? "all";
    const parsedOwner = monthOwnerScopeSchema.safeParse(rawOwner);
    if (!parsedOwner.success) {
      return c.json(
        errorResponse(
          "VALIDATION_ERROR",
          "Filtro owner inválido. Use all, me ou partner.",
        ),
        400,
      );
    }

    const ownerScope = parsedOwner.data;
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const household = await storage.getHouseholdForUser(user.id);
    const members = household?.members ?? [];
    const memberLabels = buildMemberLabels(members);
    const partnerMember = members.find((m) => m.userId !== user.id) ?? null;

    let targetUserIds: string[];
    if (ownerScope === "me") {
      targetUserIds = [user.id];
    } else if (ownerScope === "partner") {
      targetUserIds = partnerMember ? [partnerMember.userId] : [];
    } else {
      targetUserIds =
        members.length > 0 ? members.map((m) => m.userId) : [user.id];
    }

    const reserves = await storage.listReservesForUsers(targetUserIds);
    const visibleReserves = reserves.filter((r) => !r.isHidden);
    const totalBalanceCents = visibleReserves.reduce(
      (sum, r) => sum + r.balanceCents,
      0,
    );

    const body: ReservesListResponse = {
      ownerScope,
      memberLabels,
      totalBalanceCents,
      visibleCount: visibleReserves.length,
      reserves,
    };
    return c.json(body, 200);
  });

  router.post("/reserves", requireAuth, async (c) => {
    const parsed = await parseJsonBody(
      c.req.raw,
      createReserveRequestSchema,
      { fallbackMessage: "Dados da reserva inválidos." },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const reserve = await storage.createReserve(
      user.id,
      {
        name: parsed.data.name,
        balanceCents: parsed.data.balanceCents,
        goalCents: parsed.data.goalCents ?? null,
        flavor: parsed.data.flavor ?? "ceu",
        institutionName: parsed.data.institutionName ?? "",
        investmentType: "MANUAL",
      },
      now,
    );

    const body: ReserveResponse = { reserve };
    return c.json(body, 201);
  });

  router.patch("/reserves/:id", requireAuth, async (c) => {
    const reserveId = c.req.param("id");
    const parsed = await parseJsonBody(
      c.req.raw,
      updateReserveRequestSchema,
      { fallbackMessage: "Dados de atualização da reserva inválidos." },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const household = await storage.getHouseholdForUser(user.id);
    const allowedUserIds = household && c.req.query("owner") !== "me"
      ? household.members.map((m) => m.userId)
      : [user.id];

    const existing = await storage.getReserveByIdForUsers(
      allowedUserIds,
      reserveId,
    );
    if (!existing) {
      return c.json(
        errorResponse("RESERVE_NOT_FOUND", "Reserva não encontrada."),
        404,
      );
    }

    const patch = {
      ...(parsed.data.customName !== undefined
        ? { customName: parsed.data.customName }
        : {}),
      ...(parsed.data.goalCents !== undefined
        ? { goalCents: parsed.data.goalCents }
        : {}),
      ...(parsed.data.flavor !== undefined
        ? { flavor: parsed.data.flavor }
        : {}),
      ...(parsed.data.isHidden !== undefined
        ? { isHidden: parsed.data.isHidden }
        : {}),
      ...(existing.externalSource === null &&
      parsed.data.balanceCents !== undefined
        ? { balanceCents: parsed.data.balanceCents }
        : {}),
      ...(existing.externalSource === null &&
      parsed.data.institutionName !== undefined
        ? { institutionName: parsed.data.institutionName }
        : {}),
    };

    const updated = await storage.updateReserve(
      existing.userId,
      existing.id,
      patch,
      now,
    );
    if (!updated) {
      return c.json(
        errorResponse("RESERVE_NOT_FOUND", "Reserva não encontrada."),
        404,
      );
    }

    const body: ReserveResponse = { reserve: updated };
    return c.json(body, 200);
  });

  router.delete("/reserves/:id", requireAuth, async (c) => {
    const reserveId = c.req.param("id");
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));

    const deleted = await storage.deleteReserve(user.id, reserveId);
    if (!deleted) {
      return c.json(
        errorResponse("RESERVE_NOT_FOUND", "Reserva não encontrada."),
        404,
      );
    }

    const body: DeleteReserveResponse = { deletedReserveId: reserveId };
    return c.json(body, 200);
  });

  return router;
}
