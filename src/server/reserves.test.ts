import { describe, expect, it } from "vitest";
import type {
  DeleteReserveResponse,
  PluggySyncResponse,
  ReserveResponse,
  ReservesListResponse,
} from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import {
  InMemoryPluggyAdapter,
  PluggyAdapterError,
} from "./adapters/pluggy.ts";
import { createApp } from "./app.ts";

const TEST_ENCRYPTION_KEY = Buffer.from(
  "0123456789abcdef0123456789abcdef",
  "utf8",
).toString("base64");

const FIXED_NOW = new Date("2026-12-15T12:00:00.000Z");

function setupReservesHarness() {
  const authAdapter = new InMemoryAuthAdapter();
  const storageAdapter = new InMemoryStorageAdapter();
  const pluggyAdapter = new InMemoryPluggyAdapter();

  authAdapter.registerToken("token-ryan", {
    id: "user-ryan",
    email: "ryan@dindin.app",
    displayName: "Ryan",
  });
  authAdapter.registerToken("token-julia", {
    id: "user-julia",
    email: "julia@dindin.app",
    displayName: "Julia",
  });
  authAdapter.registerToken("token-bruno", {
    id: "user-bruno",
    email: "bruno@dindin.app",
    displayName: "Bruno",
  });

  const app = createApp({
    authAdapter,
    storageAdapter,
    adminStorageAdapter: storageAdapter,
    pluggyAdapter,
    pluggyEncryptionKey: TEST_ENCRYPTION_KEY,
    now: () => FIXED_NOW,
  });

  return { app, storageAdapter, pluggyAdapter };
}

describe("Seam 1 · Reservas & Cofrinhos (Pluggy /investments + CRUD Manual + Casal)", () => {
  it("sincroniza investimentos/cofrinhos do Pluggy via GET /investments, preserva apelido/meta/ocultar em resyncs e filtra por escopo do casal", async () => {
    const { app, pluggyAdapter } = setupReservesHarness();

    // Forma casal Ryan + Julia
    const hhRes = await app.request("/api/household", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ryan",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: "Nosso dindin" }),
    });
    const { household } = (await hhRes.json()) as {
      household: { inviteCode: string };
    };
    await app.request("/api/household/join", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-julia",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ inviteCode: household.inviteCode }),
    });

    // Conecta banco de Ryan com 2 investimentos ativos + 1 resgatado (zerado)
    pluggyAdapter.registerCredentials("cid-ryan", "sec-ryan");
    pluggyAdapter.seedItem({
      id: "item-nubank-ryan",
      connector: { id: 201, name: "Nubank" },
    });
    pluggyAdapter.seedAccounts("item-nubank-ryan", [
      {
        id: "acc-bank-1",
        itemId: "item-nubank-ryan",
        type: "BANK",
        subtype: "CHECKING_ACCOUNT",
        name: "Conta Nubank",
        number: "1234",
        balance: 1500,
        currencyCode: "BRL",
      },
    ]);
    pluggyAdapter.seedInvestments("item-nubank-ryan", [
      {
        id: "inv-rdb-1",
        itemId: "item-nubank-ryan",
        type: "FIXED_INCOME",
        subtype: "RDB",
        name: "RDB Resgate Imediato",
        balance: 8500.5,
        rate: 100,
        rateType: "CDI",
        status: "ACTIVE",
        institution: { name: "Nubank" },
      },
      {
        id: "inv-cdb-2",
        itemId: "item-nubank-ryan",
        type: "FIXED_INCOME",
        subtype: "CDB",
        name: "CDB Liquidez Diária",
        balance: 2000.0,
        rate: 115,
        rateType: "CDI",
        status: "ACTIVE",
        institution: { name: "Nubank" },
      },
      {
        id: "inv-closed-3",
        itemId: "item-nubank-ryan",
        type: "FIXED_INCOME",
        subtype: "RDB",
        name: "RDB Antigo Resgatado",
        balance: 0,
        status: "TOTAL_WITHDRAWAL",
      },
    ]);

    const connRes = await app.request("/api/pluggy/connections", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ryan",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        label: "Nubank Ryan",
        pluggyClientId: "cid-ryan",
        pluggyClientSecret: "sec-ryan",
        pluggyItemId: "item-nubank-ryan",
      }),
    });
    expect(connRes.status).toBe(201);

    const syncRes = await app.request("/api/pluggy/sync", {
      method: "POST",
      headers: { Authorization: "Bearer token-ryan" },
    });
    expect(syncRes.status).toBe(200);
    const syncBody = (await syncRes.json()) as PluggySyncResponse;
    expect(syncBody.syncedConnections).toBe(1);

    // Julia cria uma reserva manual de R$ 1.500,00 com meta de R$ 5.000,00
    const manualRes = await app.request("/api/reserves", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-julia",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Viagem Japão",
        balanceCents: 150000,
        goalCents: 500000,
        flavor: "ceu",
        institutionName: "Cofrinho Inter",
      }),
    });
    expect(manualRes.status).toBe(201);
    const { reserve: juliaManual } = (await manualRes.json()) as ReserveResponse;
    expect(juliaManual.investmentType).toBe("MANUAL");

    // GET /api/reserves?owner=all -> 3 reservas (8500,50 + 2000,00 + 1500,00 = 12000,50)
    const allRes = await app.request("/api/reserves?owner=all", {
      headers: { Authorization: "Bearer token-ryan" },
    });
    expect(allRes.status).toBe(200);
    const allBody = (await allRes.json()) as ReservesListResponse;
    expect(allBody.reserves).toHaveLength(3);
    expect(allBody.visibleCount).toBe(3);
    expect(allBody.totalBalanceCents).toBe(1200050);
    expect(allBody.memberLabels).toEqual({
      "user-ryan": "Ryan",
      "user-julia": "Julia",
    });

    const rdbReserve = allBody.reserves.find(
      (r) => r.externalId === "inv-rdb-1",
    )!;
    expect(rdbReserve.rateLabel).toBe("100% CDI");
    expect(rdbReserve.institutionName).toBe("Nubank");
    expect(rdbReserve.balanceCents).toBe(850050);

    // Renomeia o RDB para "Reserva de emergência", define meta e tenta alterar saldo (saldo Pluggy é protegido)
    const patchRdb = await app.request(`/api/reserves/${rdbReserve.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-julia",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        customName: "Reserva de emergência",
        goalCents: 2000000,
        balanceCents: 9999999,
      }),
    });
    expect(patchRdb.status).toBe(200);
    const { reserve: patchedRdb } = (await patchRdb.json()) as ReserveResponse;
    expect(patchedRdb.customName).toBe("Reserva de emergência");
    expect(patchedRdb.goalCents).toBe(2000000);
    expect(patchedRdb.balanceCents).toBe(850050);

    // Oculta o CDB do total
    const cdbReserve = allBody.reserves.find(
      (r) => r.externalId === "inv-cdb-2",
    )!;
    await app.request(`/api/reserves/${cdbReserve.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ryan",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ isHidden: true }),
    });

    // Nova sync com saldo atualizado do RDB (R$ 9.000,00) -> atualiza saldo e PRESERVA customName, goalCents e isHidden
    pluggyAdapter.seedInvestments("item-nubank-ryan", [
      {
        id: "inv-rdb-1",
        itemId: "item-nubank-ryan",
        type: "FIXED_INCOME",
        subtype: "RDB",
        name: "RDB Resgate Imediato",
        balance: 9000.0,
        rate: 100,
        rateType: "CDI",
        status: "ACTIVE",
        institution: { name: "Nubank" },
      },
      {
        id: "inv-cdb-2",
        itemId: "item-nubank-ryan",
        type: "FIXED_INCOME",
        subtype: "CDB",
        name: "CDB Liquidez Diária",
        balance: 2100.0,
        rate: 115,
        rateType: "CDI",
        status: "ACTIVE",
        institution: { name: "Nubank" },
      },
    ]);

    await app.request("/api/pluggy/sync", {
      method: "POST",
      headers: { Authorization: "Bearer token-ryan" },
    });

    const afterResync = (await (
      await app.request("/api/reserves?owner=all", {
        headers: { Authorization: "Bearer token-ryan" },
      })
    ).json()) as ReservesListResponse;
    // Total visível: RDB (9000) + Viagem Japão (1500) = 10500 (CDB está oculto)
    expect(afterResync.visibleCount).toBe(2);
    expect(afterResync.totalBalanceCents).toBe(1050000);
    const updatedRdb = afterResync.reserves.find((r) => r.id === rdbReserve.id)!;
    expect(updatedRdb.balanceCents).toBe(900000);
    expect(updatedRdb.customName).toBe("Reserva de emergência");
    expect(updatedRdb.goalCents).toBe(2000000);

    // Filtros owner=me e owner=partner
    const meRes = (await (
      await app.request("/api/reserves?owner=me", {
        headers: { Authorization: "Bearer token-ryan" },
      })
    ).json()) as ReservesListResponse;
    expect(meRes.totalBalanceCents).toBe(900000);

    const partnerRes = (await (
      await app.request("/api/reserves?owner=partner", {
        headers: { Authorization: "Bearer token-ryan" },
      })
    ).json()) as ReservesListResponse;
    expect(partnerRes.totalBalanceCents).toBe(150000);

    // Isolamento: Bruno não vê reservas do casal e recebe 404 ao tentar editar/excluir
    const brunoList = (await (
      await app.request("/api/reserves", {
        headers: { Authorization: "Bearer token-bruno" },
      })
    ).json()) as ReservesListResponse;
    expect(brunoList.reserves).toHaveLength(0);

    const brunoPatch = await app.request(`/api/reserves/${juliaManual.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-bruno",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ customName: "Hack" }),
    });
    expect(brunoPatch.status).toBe(404);

    // Julia atualiza saldo da reserva manual e depois exclui
    const juliaEdit = await app.request(`/api/reserves/${juliaManual.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-julia",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ balanceCents: 220000 }),
    });
    expect(juliaEdit.status).toBe(200);
    expect(((await juliaEdit.json()) as ReserveResponse).reserve.balanceCents).toBe(
      220000,
    );

    const juliaDel = await app.request(`/api/reserves/${juliaManual.id}`, {
      method: "DELETE",
      headers: { Authorization: "Bearer token-julia" },
    });
    expect(juliaDel.status).toBe(200);
    expect((await juliaDel.json()) as DeleteReserveResponse).toEqual({
      deletedReserveId: juliaManual.id,
    });
  });

  it("não falha a sincronização de contas/transações quando o conector Pluggy retorna erro em /investments", async () => {
    const { app, pluggyAdapter } = setupReservesHarness();

    pluggyAdapter.registerCredentials("cid-noinv", "sec-noinv");
    pluggyAdapter.seedItem({
      id: "item-noinv",
      connector: { id: 300, name: "Banco Sem Investimentos" },
    });
    pluggyAdapter.seedAccounts("item-noinv", [
      {
        id: "acc-noinv-1",
        itemId: "item-noinv",
        type: "BANK",
        subtype: "CHECKING_ACCOUNT",
        name: "Conta Corrente",
        number: "0001",
        balance: 500,
        currencyCode: "BRL",
      },
    ]);
    pluggyAdapter.listInvestments = async () => {
      throw new PluggyAdapterError(
        "PLUGGY_UPSTREAM_ERROR",
        "Endpoint /investments não suportado neste conector.",
        403,
      );
    };

    const connRes = await app.request("/api/pluggy/connections", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ryan",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        label: "Banco Simples",
        pluggyClientId: "cid-noinv",
        pluggyClientSecret: "sec-noinv",
        pluggyItemId: "item-noinv",
      }),
    });
    expect(connRes.status).toBe(201);

    const syncRes = await app.request("/api/pluggy/sync", {
      method: "POST",
      headers: { Authorization: "Bearer token-ryan" },
    });
    expect(syncRes.status).toBe(200);
    const syncBody = (await syncRes.json()) as PluggySyncResponse;
    expect(syncBody.results[0]?.status).toBe("ok");
  });
});
