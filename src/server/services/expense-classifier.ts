import { z } from "zod";
import type { Category } from "../../shared/domain.ts";
import { payableEmojiOptions, payableEmojis, type PayableEmoji } from "../../shared/payable-emoji.ts";

export type ExpenseClassifier = (
  description: string,
  categories: readonly Category[],
) => Promise<{ emoji?: PayableEmoji; categoryId?: string }>;

const choiceSchema = z.object({ type: z.literal("choice"), choice: z.string() });

export function createExpenseClassifier(apiKey: string, fetcher = fetch): ExpenseClassifier {
  return async (description, categories) => {
    const emojis = Object.fromEntries(payableEmojis.map((emoji, index) => [`emoji_${index}`, payableEmojiOptions[emoji]]));
    // Reserve one option for a description that doesn't identify any category.
    const candidates = categories.slice(0, 254);
    const criteria = Object.fromEntries(candidates.map(({ name }, index) => [`category_${index}`, name]));
    const response = await fetcher("https://generativelanguage.googleapis.com/v1beta/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({
        model: "gemini-decision-1",
        input: description,
        questions: {
          emoji: { type: "choice", instructions: "Choose the icon that best matches the expense description.", criteria: emojis },
          ...(candidates.length > 0 ? {
            category: {
              type: "choice",
              instructions: "Choose the best category for the expense. Use other if no category fits or the description is unclear.",
              criteria: { ...criteria, other: "Description insufficient, or none of these categories fit." },
            },
          } : {}),
        },
      }),
    });
    if (!response.ok) throw new Error("Gemini Decision não conseguiu classificar a despesa.");
    const { answers } = z.object({ answers: z.record(z.string(), z.unknown()) }).parse(await response.json());
    const emoji = choiceSchema.safeParse(answers.emoji);
    const category = choiceSchema.safeParse(answers.category);
    return {
      emoji: emoji.success && Object.hasOwn(emojis, emoji.data.choice)
        ? payableEmojis[Number(emoji.data.choice.slice("emoji_".length))]
        : undefined,
      categoryId: category.success && Object.hasOwn(criteria, category.data.choice)
        ? candidates[Number(category.data.choice.slice("category_".length))]?.id
        : undefined,
    };
  };
}
