import { expect, it } from "vitest";
import { suggestPayableEmoji } from "./payable-emoji.ts";

it("prioriza a descrição e usa a categoria quando não reconhece a despesa", () => {
  expect(suggestPayableEmoji("Entrega de queijo lunar", "Foguetes")).toBe("🧀");
  expect(suggestPayableEmoji("Manutenção do teletransportador", "Foguetes")).toBe("🛠️");
  expect(suggestPayableEmoji("Despesa 123", "Farmácia")).toBe("💊");
  expect(suggestPayableEmoji("XYZ 123")).toBe("🧾");
});
