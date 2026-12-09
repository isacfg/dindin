import { describe, expect, it } from "vitest";
import type {
  CreateEntryResponse,
  MonthSummaryResponse,
} from "../shared/index.ts";
import {
  InMemoryAuthAdapter,
  InMemoryStorageAdapter,
} from "./adapters/in-memory.ts";
import { createApp } from "./app.ts";

async function readJson<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

function setupHarness(nowDate = new Date("2026-12-18T12:00:00.000Z")) {
  const authAdapter = new InMemoryAuthAdapter();
  const storageAdapter = new InMemoryStorageAdapter();
  authAdapter.registerToken("token-ana", {
    id: "user-ana",
    email: "ana@dindin.app",
    displayName: "Ana Silva",
  });
  authAdapter.registerToken("token-bruno", {
    id: "user-bruno",
    email: "bruno@dindin.app",
    displayName: "Bruno Costa",
  });

  const app = createApp({
    authAdapter,
    storageAdapter,
    now: () => nowDate,
  });

  return { authAdapter, storageAdapter, app };
}

async function getCategoriesByFlavor(
  app: ReturnType<typeof createApp>,
  token = "token-ana",
): Promise<Map<string, string>> {
  const meRes = await app.request("/api/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const me = await readJson<{
    categories: Array<{ id: string; flavor: string }>;
  }>(meRes);
  return new Map(me.categories.map((c) => [c.flavor, c.id]));
}

describe("Seam 1 · Recorrências Mensais para Entradas e Gastos Fixos (UC-11)", () => {
  it("cria entradas e gastos fixos com isFixed=true e projeta idempotentemente em meses futuros com clamp de dia 31", async () => {
    const { app, storageAdapter } = setupHarness();
    const catByFlavor = await getCategoriesByFlavor(app);
    const moradiaId = catByFlavor.get("goiaba")!;
    const assinaturasId = catByFlavor.get("cupuacu")!;

    storageAdapter.seedCards([
      {
        id: "card-nubank",
        userId: "user-ana",
        name: "Nubank",
        color: "acai",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ]);

    // 1. Entrada fixa (Salário dia 5)
    const salaryRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 460000,
        occurredOn: "2026-12-05",
        description: "Salário",
        isFixed: true,
      }),
    });
    expect(salaryRes.status).toBe(201);
    const salaryBody = await readJson<CreateEntryResponse>(salaryRes);
    expect(salaryBody.entry.recurrenceId).not.toBeNull();
    expect(salaryBody.entry.recurrenceMonth).toBe("2026-12");

    // 2. Gasto fixo no dia 31 (Aluguel) para validar clamp em Fevereiro
    const rentRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 155000,
        occurredOn: "2026-12-31",
        categoryId: moradiaId,
        description: "Aluguel",
        isFixed: true,
      }),
    });
    expect(rentRes.status).toBe(201);
    const rentBody = await readJson<CreateEntryResponse>(rentRes);
    expect(rentBody.entry.recurrenceId).not.toBeNull();
    expect(rentBody.entry.recurrenceMonth).toBe("2026-12");

    // 3. Gasto fixo no cartão (Netflix)
    const netflixRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 6000,
        occurredOn: "2026-12-10",
        categoryId: assinaturasId,
        cardId: "card-nubank",
        description: "Netflix",
        isFixed: true,
      }),
    });
    expect(netflixRes.status).toBe(201);

    // 4. Gasto avulso em dezembro (não deve ir para janeiro)
    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 12000,
        occurredOn: "2026-12-15",
        categoryId: moradiaId,
        description: "Lâmpada",
      }),
    });

    // Mês anterior ao startMonth (2026-11) não deve receber nada
    const novRes = await app.request("/api/months/2026-11", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const novSummary = await readJson<MonthSummaryResponse>(novRes);
    expect(novSummary.entries).toHaveLength(0);

    // Janeiro 2027 deve materializar apenas os 3 itens fixos
    const janRes1 = await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-ana" },
    });
    expect(janRes1.status).toBe(200);
    const janSummary1 = await readJson<MonthSummaryResponse>(janRes1);
    expect(janSummary1.incomeCents).toBe(460000);
    // Apenas Aluguel (1550,00) soma no total; Netflix (60,00) está na fatura do cartão
    expect(janSummary1.expenseCents).toBe(155000);
    expect(janSummary1.sobraCents).toBe(305000);
    expect(janSummary1.entries).toHaveLength(3);
    expect(
      janSummary1.entries.find((e) => e.description === "Aluguel")?.occurredOn,
    ).toBe("2027-01-31");
    expect(janSummary1.invoices[0]?.fixedCount).toBe(1);
    expect(janSummary1.invoices[0]?.totalCents).toBe(6000);

    // Chamada repetida em Janeiro 2027 não duplica registros
    const janRes2 = await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const janSummary2 = await readJson<MonthSummaryResponse>(janRes2);
    expect(janSummary2.entries).toHaveLength(3);
    expect(janSummary2.entries.map((e) => e.id).sort()).toEqual(
      janSummary1.entries.map((e) => e.id).sort(),
    );

    // Fevereiro 2027 (não bissexto) deve clamp dia 31 -> 2027-02-28
    const febRes = await app.request("/api/months/2027-02", {
      headers: { Authorization: "Bearer token-ana" },
    });
    const febSummary = await readJson<MonthSummaryResponse>(febRes);
    expect(
      febSummary.entries.find((e) => e.description === "Aluguel")?.occurredOn,
    ).toBe("2027-02-28");

    // Isolamento de usuário: Bruno não recebe recorrências de Ana
    const brunoJan = await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-bruno" },
    });
    const brunoSummary = await readJson<MonthSummaryResponse>(brunoJan);
    expect(brunoSummary.entries).toHaveLength(0);
  });

  it("edição e exclusão com scope=single_month alteram/ocultam apenas M, preservando M-1 e M+1 (aceitando query ou body e validando scope inválido)", async () => {
    const { app } = setupHarness();
    const catByFlavor = await getCategoriesByFlavor(app);
    const moradiaId = catByFlavor.get("goiaba")!;

    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 155000,
        occurredOn: "2026-12-05",
        categoryId: moradiaId,
        description: "Aluguel",
        isFixed: true,
      }),
    });

    // Materializa Jan 2027 e Fev 2027
    const janSummary1 = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    const janEntry = janSummary1.entries[0]!;

    // Edita apenas Jan 2027 para R$ 1.800,00 com scope=single_month
    const patchRes = await app.request(`/api/entries/${janEntry.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amountCents: 180000,
        description: "Aluguel + condomínio",
        scope: "single_month",
      }),
    });
    expect(patchRes.status).toBe(200);

    // Dezembro (M-1) e Fevereiro (M+1) mantêm R$ 1.550,00
    const decSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2026-12", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(decSummary.entries[0]?.amountCents).toBe(155000);
    expect(decSummary.entries[0]?.description).toBe("Aluguel");

    const janAfterPatch = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janAfterPatch.entries).toHaveLength(1);
    expect(janAfterPatch.entries[0]?.amountCents).toBe(180000);
    expect(janAfterPatch.entries[0]?.description).toBe("Aluguel + condomínio");

    const febSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(febSummary.entries).toHaveLength(1);
    expect(febSummary.entries[0]?.amountCents).toBe(155000);

    // Scope inválido no DELETE retorna 400 VALIDATION_ERROR
    const invalidDelRes = await app.request(
      `/api/entries/${janEntry.id}?scope=all_months`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer token-ana" },
      },
    );
    expect(invalidDelRes.status).toBe(400);

    // Exclui apenas Jan 2027 via query ?scope=single_month
    const delJanRes = await app.request(
      `/api/entries/${janEntry.id}?scope=single_month`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer token-ana" },
      },
    );
    expect(delJanRes.status).toBe(200);

    // Reconsultar Jan 2027 NÃO deve recriar o item (exceção skip)
    const janAfterDelete = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janAfterDelete.entries).toHaveLength(0);

    // Dezembro (M-1) e Fevereiro (M+1) continuam intactos; Março (M+2) continua projetando
    const decAfterDelete = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2026-12", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(decAfterDelete.entries).toHaveLength(1);

    const febAfterDelete = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(febAfterDelete.entries).toHaveLength(1);
    expect(febAfterDelete.entries[0]?.amountCents).toBe(155000);

    // Exclusão com body JSON { scope: "single_month" } também funciona em Fev 2027
    const delFebRes = await app.request(
      `/api/entries/${febAfterDelete.entries[0]!.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: "Bearer token-ana",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ scope: "single_month" }),
      },
    );
    expect(delFebRes.status).toBe(200);

    const febAfterBodyDelete = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(febAfterBodyDelete.entries).toHaveLength(0);

    const marSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-03", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(marSummary.entries).toHaveLength(1);
    expect(marSummary.entries[0]?.amountCents).toBe(155000);
  });

  it("edição e exclusão com scope=this_and_future em M > startMonth altera/remove M e M+1 e jamais altera M-1", async () => {
    const { app, storageAdapter } = setupHarness();
    await getCategoriesByFlavor(app);

    // Cria Salário fixo em Dez 2026 (R$ 4.600,00)
    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 460000,
        occurredOn: "2026-12-05",
        description: "Salário",
        isFixed: true,
      }),
    });

    // Materializa Jan 2027 e Fev 2027 previamente para garantir limpeza de meses já materializados
    const janSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    await app.request("/api/months/2027-02", {
      headers: { Authorization: "Bearer token-ana" },
    });

    const janSalary = janSummary.entries[0]!;

    // Edita Jan 2027 (M > startMonth) com scope=this_and_future para R$ 5.200,00 no dia 10
    const patchRes = await app.request(`/api/entries/${janSalary.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amountCents: 520000,
        occurredOn: "2027-01-10",
        description: "Salário reajustado",
        scope: "this_and_future",
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchedBody = await readJson<{ entry: { recurrenceId: string | null } }>(
      patchRes,
    );
    expect(patchedBody.entry.recurrenceId).not.toBe(janSalary.recurrenceId);

    // Dezembro (M-1) permanece intacto: R$ 4.600,00, dia 5, "Salário"
    const decAfterPatch = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2026-12", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(decAfterPatch.incomeCents).toBe(460000);
    expect(decAfterPatch.entries[0]?.description).toBe("Salário");
    expect(decAfterPatch.entries[0]?.occurredOn).toBe("2026-12-05");

    // Jan 2027, Fev 2027 (já materializado antes!) e Mar 2027 usam os novos dados
    for (const month of ["2027-01", "2027-02", "2027-03"]) {
      const summary = await readJson<MonthSummaryResponse>(
        await app.request(`/api/months/${month}`, {
          headers: { Authorization: "Bearer token-ana" },
        }),
      );
      expect(summary.incomeCents).toBe(520000);
      expect(summary.entries[0]?.description).toBe("Salário reajustado");
      expect(summary.entries[0]?.occurredOn).toBe(`${month}-10`);
    }

    // Regra antiga encerrada em 2026-12 (startMonth <= endMonth)
    const oldRecurrence = await storageAdapter.getRecurrenceById(
      "user-ana",
      janSalary.recurrenceId!,
    );
    expect(oldRecurrence?.endMonth).toBe("2026-12");

    // Agora exclui Fev 2027 com scope=this_and_future
    const febSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    const febSalary = febSummary.entries[0]!;

    const delRes = await app.request(
      `/api/entries/${febSalary.id}?scope=this_and_future`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer token-ana" },
      },
    );
    expect(delRes.status).toBe(200);

    // Dezembro (R$ 4.600) e Janeiro (R$ 5.200) permanecem intactos; Fevereiro e Março ficam sem renda
    const decFinal = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2026-12", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(decFinal.incomeCents).toBe(460000);

    const janFinal = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janFinal.incomeCents).toBe(520000);

    const febFinal = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(febFinal.entries).toHaveLength(0);

    const marFinal = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-03", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(marFinal.entries).toHaveLength(0);
  });

  it("edição e exclusão com scope=this_and_future no próprio startMonth atualiza/remove a regra sem violar end_month >= start_month", async () => {
    const { app, storageAdapter } = setupHarness();
    const catByFlavor = await getCategoriesByFlavor(app);
    const assinaturasId = catByFlavor.get("cupuacu")!;

    const createRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 6000,
        occurredOn: "2026-12-10",
        categoryId: assinaturasId,
        description: "Netflix",
        isFixed: true,
      }),
    });
    const created = await readJson<CreateEntryResponse>(createRes);
    const recId = created.entry.recurrenceId!;

    // Materializa Jan 2027 antes da edição no startMonth
    await app.request("/api/months/2027-01", {
      headers: { Authorization: "Bearer token-ana" },
    });

    // Edita no próprio startMonth (2026-12) com this_and_future
    const patchRes = await app.request(`/api/entries/${created.entry.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amountCents: 7500,
        description: "Netflix 4K",
        scope: "this_and_future",
      }),
    });
    expect(patchRes.status).toBe(200);

    const janSummary = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janSummary.expenseCents).toBe(7500);
    expect(janSummary.entries[0]?.description).toBe("Netflix 4K");

    // Exclui no próprio startMonth (2026-12) com this_and_future
    const delRes = await app.request(
      `/api/entries/${created.entry.id}?scope=this_and_future`,
      {
        method: "DELETE",
        headers: { Authorization: "Bearer token-ana" },
      },
    );
    expect(delRes.status).toBe(200);

    expect(await storageAdapter.getRecurrenceById("user-ana", recId)).toBeNull();

    const decAfter = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2026-12", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(decAfter.entries).toHaveLength(0);

    const janAfter = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janAfter.entries).toHaveLength(0);
  });

  it("PATCH com scope=this_and_future mudando occurredOn para outro mês ajusta startMonth e recurrenceMonth sem colisão", async () => {
    const { app, storageAdapter } = setupHarness();
    const catByFlavor = await getCategoriesByFlavor(app);
    const moradiaId = catByFlavor.get("goiaba")!;

    // Caso B: recorrência inicia em 2026-12; materializa 2027-01 e move 2027-01 para 2027-02 com this_and_future
    await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "expense",
        amountCents: 100000,
        occurredOn: "2026-12-05",
        categoryId: moradiaId,
        description: "Aluguel",
        isFixed: true,
      }),
    });

    const jan1 = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    const janEntry = jan1.entries[0]!;

    const movePatch = await app.request(`/api/entries/${janEntry.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amountCents: 120000,
        occurredOn: "2027-02-15",
        scope: "this_and_future",
      }),
    });
    expect(movePatch.status).toBe(200);
    const movedBody = (await movePatch.json()) as {
      entry: {
        competencia: string;
        recurrenceMonth: string;
        recurrenceId: string;
      };
    };
    expect(movedBody.entry.competencia).toBe("2027-02");
    expect(movedBody.entry.recurrenceMonth).toBe("2027-02");

    const splitRec = await storageAdapter.getRecurrenceById(
      "user-ana",
      movedBody.entry.recurrenceId,
    );
    expect(splitRec?.startMonth).toBe("2027-02");

    const janAfterMove = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-01", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(janAfterMove.entries).toHaveLength(0);

    const febAfterMove = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-02", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(febAfterMove.entries).toHaveLength(1);
    expect(febAfterMove.entries[0]?.amountCents).toBe(120000);

    const marAfterMove = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-03", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(marAfterMove.entries).toHaveLength(1);
    expect(marAfterMove.entries[0]?.occurredOn).toBe("2027-03-15");

    // Caso A: recorrência inicia em 2027-04 e tem o próprio startMonth movido para 2027-05
    const aprilRes = await app.request("/api/entries", {
      method: "POST",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        kind: "income",
        amountCents: 300000,
        occurredOn: "2027-04-05",
        description: "Bolsa",
        isFixed: true,
      }),
    });
    const aprilEntry = (await readJson<CreateEntryResponse>(aprilRes)).entry;
    const aprilRecId = aprilEntry.recurrenceId!;

    const moveCaseA = await app.request(`/api/entries/${aprilEntry.id}`, {
      method: "PATCH",
      headers: {
        Authorization: "Bearer token-ana",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        occurredOn: "2027-05-10",
        scope: "this_and_future",
      }),
    });
    expect(moveCaseA.status).toBe(200);
    const movedCaseABody = (await moveCaseA.json()) as {
      entry: { competencia: string; recurrenceMonth: string };
    };
    expect(movedCaseABody.entry.competencia).toBe("2027-05");
    expect(movedCaseABody.entry.recurrenceMonth).toBe("2027-05");

    const updatedAprilRec = await storageAdapter.getRecurrenceById(
      "user-ana",
      aprilRecId,
    );
    expect(updatedAprilRec?.startMonth).toBe("2027-05");

    const aprilAfter = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-04", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(aprilAfter.incomeCents).toBe(0);

    const mayAfter = await readJson<MonthSummaryResponse>(
      await app.request("/api/months/2027-05", {
        headers: { Authorization: "Bearer token-ana" },
      }),
    );
    expect(mayAfter.incomeCents).toBe(300000);
    expect(mayAfter.incomeCount).toBe(1);
  });
});
