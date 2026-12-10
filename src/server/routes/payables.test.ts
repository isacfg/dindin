import { expect, it } from "vitest";
import { createEntryResponseSchema, meResponseSchema } from "../../shared/domain.ts";
import { InMemoryAuthAdapter, InMemoryStorageAdapter } from "../adapters/in-memory.ts";
import { createApp } from "../app.ts";

it("prevê contas pelo vencimento e só desconta do saldo quando pagas", async () => {
  const authAdapter = new InMemoryAuthAdapter();
  authAdapter.registerToken("ana", { id: "ana", email: "ana@example.test" });
  authAdapter.registerToken("bia", { id: "bia", email: "bia@example.test" });
  const app = createApp({
    authAdapter,
    storageAdapter: new InMemoryStorageAdapter(),
    now: () => new Date("2027-01-03T12:00:00Z"),
  });
  const headers = { Authorization: "Bearer ana", "Content-Type": "application/json" };
  const { categories } = meResponseSchema.parse(await (await app.request("/api/me", { headers })).json());
  const [category] = categories;
  if (!category) throw new Error("Categoria padrão ausente.");
  const input = {
    description: "Pizza de meteorito",
    amountCents: 20000,
    categoryId: category.id,
    purchasedOn: "2026-11-20",
    dueOn: "2026-12-20",
    paidOn: null,
    note: "1 de 2",
    emoji: "🍕",
  };
  const response = await app.request("/api/payables", {
    method: "POST", headers, body: JSON.stringify(input),
  });
  expect(response.status).toBe(201);
  const { entry } = createEntryResponseSchema.parse(await response.json());
  const month = async (competencia = "2026-12") =>
    (await app.request(`/api/months/${competencia}`, { headers })).json();

  expect(await month()).toMatchObject({ expenseCents: 0, pendingPayablesCents: 20000 });
  expect(await month("2026-11")).toMatchObject({ expenseCents: 0, pendingPayablesCents: 0 });

  const pay = async (authorization: string, paidOn: string | null = "2026-12-18") => app.request(`/api/payables/${entry.id}`, {
    method: "PATCH",
    headers: { ...headers, Authorization: authorization },
    body: JSON.stringify({ ...input, paidOn }),
  });
  expect((await pay("Bearer bia")).status).toBe(404);
  expect((await pay("Bearer ana")).status).toBe(200);
  expect((await pay("Bearer ana")).status).toBe(200);
  expect(await month()).toMatchObject({ expenseCents: 20000, pendingPayablesCents: 0 });

  const list = await app.request("/api/payables", { headers });
  expect(await list.json()).toMatchObject({
    entries: [{ id: entry.id, payable: { dueOn: "2026-12-20", paidOn: "2026-12-18", emoji: "🍕" } }],
  });

  expect((await pay("Bearer ana", "2027-01-04")).status).toBe(400);
  expect((await pay("Bearer ana", "2027-01-02")).status).toBe(200);
  expect(await month()).toMatchObject({ expenseCents: 0, pendingPayablesCents: 0 });
  expect(await month("2027-01")).toMatchObject({ expenseCents: 20000, pendingPayablesCents: 0 });

  expect((await pay("Bearer ana", null)).status).toBe(200);
  expect(await month()).toMatchObject({ expenseCents: 0, pendingPayablesCents: 20000 });
  expect(await month("2027-01")).toMatchObject({ expenseCents: 0, pendingPayablesCents: 0 });
});
