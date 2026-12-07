import { Hono, type Context } from "hono";
import {
  CARD_COLOR_IDS,
  createPluggyConnectionRequestSchema,
  updatePluggyAccountRequestSchema,
  updatePluggyConnectionRequestSchema,
  type Card,
  type CardColorId,
  type DeletePluggyConnectionResponse,
  type PluggyAccount,
  type PluggyAccountResponse,
  type PluggyConnectionRecord,
  type PluggyConnectionResponse,
  type PluggyConnectionsListResponse,
  type PublicPluggyConnection,
} from "../../shared/index.ts";
import {
  PluggyAdapterError,
  type PluggyRemoteAccount,
} from "../adapters/pluggy.ts";
import type { StorageAdapter } from "../adapters/types.ts";
import type { AppBindings } from "../app.ts";
import { requireAuth } from "../middleware/auth.ts";
import {
  decryptSecret,
  encryptSecret,
  maskIdentifierPreview,
} from "../services/crypto.ts";
import { ensureUserOnboarding } from "../services/onboarding.ts";
import { errorResponse, parseJsonBody } from "./http-helpers.ts";

function toPublicPluggyConnection(
  record: PluggyConnectionRecord,
  accounts: readonly PluggyAccount[],
): PublicPluggyConnection {
  return {
    id: record.id,
    userId: record.userId,
    pluggyItemId: record.pluggyItemId,
    label: record.label,
    institutionName: record.institutionName,
    clientIdPreview: maskIdentifierPreview(record.pluggyClientId),
    hasClientSecret: true,
    status: record.status,
    lastSyncedAt: record.lastSyncedAt,
    lastError: record.lastError,
    accounts: [...accounts],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function pickCuratedCardColor(
  cardName: string,
  existingCardsCount: number,
): CardColorId {
  const normalized = cardName.toLowerCase();
  if (normalized.includes("nubank") || normalized.includes("roxinho")) {
    return "acai";
  }
  if (normalized.includes("itaú") || normalized.includes("itau")) {
    return "maracuja";
  }
  if (
    normalized.includes("inter") ||
    normalized.includes("santander") ||
    normalized.includes("bradesco")
  ) {
    return "goiaba";
  }
  if (normalized.includes("caixa") || normalized.includes("brasil")) {
    return "ceu";
  }
  if (normalized.includes("c6") || normalized.includes("xp")) {
    return "grafite";
  }
  return CARD_COLOR_IDS[existingCardsCount % CARD_COLOR_IDS.length]!;
}

async function syncDiscoveredAccounts(
  storage: StorageAdapter,
  userId: string,
  connectionId: string,
  remoteAccounts: readonly PluggyRemoteAccount[],
  now: Date,
): Promise<PluggyAccount[]> {
  const [existingAccounts, existingCards] = await Promise.all([
    storage.listPluggyAccountsByConnection(userId, connectionId),
    storage.listCards(userId),
  ]);

  const existingByPluggyId = new Map(
    existingAccounts.map((account) => [account.pluggyAccountId, account]),
  );
  const cards: Card[] = [...existingCards];

  for (const remote of remoteAccounts) {
    const existing = existingByPluggyId.get(remote.id);
    let cardIdToAssign: string | null | undefined;

    if (!existing && remote.type === "CREDIT") {
      const cardName = remote.name.trim().slice(0, 40) || "Cartão Pluggy";
      const normalizedCardName = cardName.toLowerCase();
      let matchedCard = cards.find(
        (card) => card.name.trim().toLowerCase() === normalizedCardName,
      );
      if (!matchedCard) {
        matchedCard = await storage.createCard(
          userId,
          {
            name: cardName,
            color: pickCuratedCardColor(cardName, cards.length),
          },
          now,
        );
        cards.push(matchedCard);
      }
      cardIdToAssign = matchedCard.id;
    }

    await storage.upsertPluggyAccount(
      userId,
      {
        connectionId,
        pluggyAccountId: remote.id,
        type: remote.type,
        subtype: (remote.subtype ?? "").trim(),
        name: remote.name.trim().slice(0, 80) || "Conta Pluggy",
        numberMask: (remote.number ?? "").trim(),
        balanceCents: Math.round(remote.balance * 100),
        currencyCode: (remote.currencyCode || "BRL").trim(),
        ...(cardIdToAssign !== undefined ? { cardId: cardIdToAssign } : {}),
      },
      now,
    );
  }

  return storage.listPluggyAccountsByConnection(userId, connectionId);
}

function handlePluggyAdapterError(
  c: Context<AppBindings>,
  error: PluggyAdapterError,
) {
  if (error.code === "PLUGGY_AUTH_FAILED") {
    return c.json(errorResponse(error.code, error.message), 400);
  }
  if (error.code === "PLUGGY_ITEM_NOT_FOUND") {
    return c.json(errorResponse(error.code, error.message), 404);
  }
  return c.json(errorResponse(error.code, error.message), 502);
}

export function createPluggyRoutes(): Hono<AppBindings> {
  const router = new Hono<AppBindings>();

  router.get("/pluggy/connections", requireAuth, async (c) => {
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const [connections, accounts] = await Promise.all([
      storage.listPluggyConnections(user.id),
      storage.listPluggyAccountsForUsers([user.id]),
    ]);

    const accountsByConnection = new Map<string, PluggyAccount[]>();
    for (const account of accounts) {
      const list = accountsByConnection.get(account.connectionId) ?? [];
      list.push(account);
      accountsByConnection.set(account.connectionId, list);
    }

    const body: PluggyConnectionsListResponse = {
      connections: connections.map((conn) =>
        toPublicPluggyConnection(conn, accountsByConnection.get(conn.id) ?? []),
      ),
    };
    return c.json(body, 200);
  });

  router.post("/pluggy/connections", requireAuth, async (c) => {
    const parsed = await parseJsonBody(
      c.req.raw,
      createPluggyConnectionRequestSchema,
      { fallbackMessage: "Dados da conexão Pluggy inválidos." },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const encryptionKey = c.get("pluggyEncryptionKey");
    if (!encryptionKey?.trim()) {
      return c.json(
        errorResponse(
          "PLUGGY_NOT_CONFIGURED",
          "Integração Open Finance não configurada no servidor.",
        ),
        503,
      );
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const pluggyAdapter = c.get("pluggyAdapter");
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const existingConnections = await storage.listPluggyConnections(user.id);
    if (
      existingConnections.some(
        (conn) => conn.pluggyItemId === parsed.data.pluggyItemId,
      )
    ) {
      return c.json(
        errorResponse(
          "CONNECTION_DUPLICATE",
          "Esta conexão do Meu Pluggy já está cadastrada.",
        ),
        409,
      );
    }

    const credentials = {
      clientId: parsed.data.pluggyClientId,
      clientSecret: parsed.data.pluggyClientSecret,
    };

    let remoteItem;
    let remoteAccounts;
    try {
      remoteItem = await pluggyAdapter.verifyAndFetchItem(
        credentials,
        parsed.data.pluggyItemId,
      );
      remoteAccounts = await pluggyAdapter.listAccounts(
        credentials,
        parsed.data.pluggyItemId,
      );
    } catch (error) {
      if (error instanceof PluggyAdapterError) {
        return handlePluggyAdapterError(c, error);
      }
      throw error;
    }

    let encrypted;
    try {
      encrypted = await encryptSecret(
        parsed.data.pluggyClientSecret,
        encryptionKey,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "INVALID_ENCRYPTION_KEY"
      ) {
        return c.json(
          errorResponse(
            "PLUGGY_NOT_CONFIGURED",
            "Chave de criptografia Open Finance inválida no servidor.",
          ),
          503,
        );
      }
      throw error;
    }

    let createdRecord: PluggyConnectionRecord;
    try {
      createdRecord = await storage.createPluggyConnection(
        user.id,
        {
          pluggyItemId: parsed.data.pluggyItemId,
          label: parsed.data.label,
          institutionName: (remoteItem.connector?.name ?? "")
            .trim()
            .slice(0, 80),
          pluggyClientId: parsed.data.pluggyClientId,
          encryptedClientSecret: encrypted.ciphertext,
          secretIv: encrypted.iv,
          status: "active",
          lastSyncedAt: null,
          lastError: null,
        },
        now,
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "CONNECTION_DUPLICATE"
      ) {
        return c.json(
          errorResponse(
            "CONNECTION_DUPLICATE",
            "Esta conexão do Meu Pluggy já está cadastrada.",
          ),
          409,
        );
      }
      throw error;
    }

    const accounts = await syncDiscoveredAccounts(
      storage,
      user.id,
      createdRecord.id,
      remoteAccounts,
      now,
    );

    const body: PluggyConnectionResponse = {
      connection: toPublicPluggyConnection(createdRecord, accounts),
    };
    return c.json(body, 201);
  });

  router.patch("/pluggy/connections/:id", requireAuth, async (c) => {
    const connectionId = c.req.param("id");
    const parsed = await parseJsonBody(
      c.req.raw,
      updatePluggyConnectionRequestSchema,
      { fallbackMessage: "Dados da conexão Pluggy inválidos." },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const existing = await storage.getPluggyConnectionById(
      user.id,
      connectionId,
    );
    if (!existing) {
      return c.json(
        errorResponse("CONNECTION_NOT_FOUND", "Conexão Pluggy não encontrada."),
        404,
      );
    }

    const isRotatingCredentials =
      parsed.data.pluggyClientId !== undefined ||
      parsed.data.pluggyClientSecret !== undefined;

    if (!isRotatingCredentials) {
      const updated = await storage.updatePluggyConnection(
        user.id,
        connectionId,
        { label: parsed.data.label },
        now,
      );
      if (!updated) {
        return c.json(
          errorResponse(
            "CONNECTION_NOT_FOUND",
            "Conexão Pluggy não encontrada.",
          ),
          404,
        );
      }
      const accounts = await storage.listPluggyAccountsByConnection(
        user.id,
        connectionId,
      );
      const body: PluggyConnectionResponse = {
        connection: toPublicPluggyConnection(updated, accounts),
      };
      return c.json(body, 200);
    }

    const encryptionKey = c.get("pluggyEncryptionKey");
    if (!encryptionKey?.trim()) {
      return c.json(
        errorResponse(
          "PLUGGY_NOT_CONFIGURED",
          "Integração Open Finance não configurada no servidor.",
        ),
        503,
      );
    }

    let nextSecret: string;
    try {
      nextSecret =
        parsed.data.pluggyClientSecret ??
        (await decryptSecret(
          existing.encryptedClientSecret,
          existing.secretIv,
          encryptionKey,
        ));
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "INVALID_ENCRYPTION_KEY"
      ) {
        return c.json(
          errorResponse(
            "PLUGGY_NOT_CONFIGURED",
            "Chave de criptografia Open Finance inválida no servidor.",
          ),
          503,
        );
      }
      throw error;
    }

    const nextClientId =
      parsed.data.pluggyClientId ?? existing.pluggyClientId;
    const pluggyAdapter = c.get("pluggyAdapter");

    let remoteItem;
    let remoteAccounts;
    try {
      remoteItem = await pluggyAdapter.verifyAndFetchItem(
        { clientId: nextClientId, clientSecret: nextSecret },
        existing.pluggyItemId,
      );
      remoteAccounts = await pluggyAdapter.listAccounts(
        { clientId: nextClientId, clientSecret: nextSecret },
        existing.pluggyItemId,
      );
    } catch (error) {
      if (error instanceof PluggyAdapterError) {
        return handlePluggyAdapterError(c, error);
      }
      throw error;
    }

    const reencrypted = await encryptSecret(nextSecret, encryptionKey);
    const updated = await storage.updatePluggyConnection(
      user.id,
      connectionId,
      {
        ...(parsed.data.label !== undefined
          ? { label: parsed.data.label }
          : {}),
        pluggyClientId: nextClientId,
        encryptedClientSecret: reencrypted.ciphertext,
        secretIv: reencrypted.iv,
        institutionName:
          (remoteItem.connector?.name ?? "").trim().slice(0, 80) ||
          existing.institutionName,
        status: "active",
        lastError: null,
      },
      now,
    );
    if (!updated) {
      return c.json(
        errorResponse("CONNECTION_NOT_FOUND", "Conexão Pluggy não encontrada."),
        404,
      );
    }

    const accounts = await syncDiscoveredAccounts(
      storage,
      user.id,
      connectionId,
      remoteAccounts,
      now,
    );

    const body: PluggyConnectionResponse = {
      connection: toPublicPluggyConnection(updated, accounts),
    };
    return c.json(body, 200);
  });

  router.delete("/pluggy/connections/:id", requireAuth, async (c) => {
    const connectionId = c.req.param("id");
    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const deleted = await storage.deletePluggyConnection(user.id, connectionId);
    if (!deleted) {
      return c.json(
        errorResponse("CONNECTION_NOT_FOUND", "Conexão Pluggy não encontrada."),
        404,
      );
    }

    const body: DeletePluggyConnectionResponse = {
      deletedConnectionId: connectionId,
    };
    return c.json(body, 200);
  });

  router.patch("/pluggy/accounts/:id", requireAuth, async (c) => {
    const accountId = c.req.param("id");
    const parsed = await parseJsonBody(
      c.req.raw,
      updatePluggyAccountRequestSchema,
      { fallbackMessage: "Dados da conta conectada inválidos." },
    );
    if (!parsed.ok) {
      return c.json(errorResponse("VALIDATION_ERROR", parsed.message), 400);
    }

    const user = c.get("user");
    const storage = c.get("getStorage")(c.get("accessToken"));
    const now = c.get("now")();

    await ensureUserOnboarding(storage, user, { now });

    const userAccounts = await storage.listPluggyAccountsForUsers([user.id]);
    const existingAccount = userAccounts.find((acc) => acc.id === accountId);
    if (!existingAccount) {
      return c.json(
        errorResponse("ACCOUNT_NOT_FOUND", "Conta conectada não encontrada."),
        404,
      );
    }

    if (parsed.data.cardId !== undefined && parsed.data.cardId !== null) {
      const cards = await storage.listCards(user.id);
      const cardExists = cards.some((card) => card.id === parsed.data.cardId);
      if (!cardExists) {
        return c.json(
          errorResponse("INVALID_CARD", "Cartão não encontrado."),
          400,
        );
      }
    }

    const updated = await storage.updatePluggyAccount(
      user.id,
      accountId,
      parsed.data,
      now,
    );
    if (!updated) {
      return c.json(
        errorResponse("ACCOUNT_NOT_FOUND", "Conta conectada não encontrada."),
        404,
      );
    }

    const body: PluggyAccountResponse = { account: updated };
    return c.json(body, 200);
  });

  return router;
}
