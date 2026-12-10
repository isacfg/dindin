import { expect, it, vi } from "vitest";
import type { Category } from "../../shared/domain.ts";
import { createExpenseClassifier } from "./expense-classifier.ts";

it("envia opções fechadas ao Gemini e descarta respostas fora delas", async () => {
  const categories: Category[] = [{
    id: "category-private-id", userId: "account-private-id", name: "Alimentação",
    icon: "tag", flavor: "maracuja", isDefault: false, sortOrder: 0, createdAt: "", updatedAt: "",
  }];
  const fetcher = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({
      answers: { emoji: { type: "choice", choice: "emoji_3" }, category: { type: "choice", choice: "category_0" } },
    }))
    .mockResolvedValueOnce(Response.json({
      answers: { emoji: { type: "choice", choice: "emoji_999" }, category: { type: "choice", choice: "invalid" } },
    }));
  const classify = createExpenseClassifier("fixture-key", fetcher);

  await expect(classify("Pizza", categories)).resolves.toEqual({ emoji: "🍕", categoryId: "category-private-id" });
  const [url, request] = fetcher.mock.calls[0] ?? [];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/decisions");
  expect(JSON.parse(String(request?.body))).toMatchObject({
    model: "gemini-decision-1", input: "Pizza",
    questions: { category: { criteria: { category_0: "Alimentação" } } },
  });
  expect(request?.body).not.toContain("private-id");
  await expect(classify("Despesa", categories)).resolves.toEqual({ emoji: undefined, categoryId: undefined });
});
