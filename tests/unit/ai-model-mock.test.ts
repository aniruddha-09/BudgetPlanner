import { describe, expect, it } from "vitest";
import { generateObject } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { quickAddObjectSchema } from "@/lib/ai-schemas";

describe("mocked language model", () => {
  it("parses structured quick-add output from MockLanguageModelV3", async () => {
    const model = new MockLanguageModelV3({
      doGenerate: async () => ({
        content: [
          {
            type: "text",
            text: JSON.stringify({
              amount: 450,
              type: "EXPENSE",
              category: "Dining",
              merchant: "Swiggy",
              date: "2026-12-24",
              note: "Swiggy",
            }),
          },
        ],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: { total: 8, noCache: 8, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 16, text: 16, reasoning: 0 },
        },
        warnings: [],
      }),
    });

    const result = await generateObject({
      model,
      schema: quickAddObjectSchema,
      prompt: "450 on swiggy yesterday",
    });

    expect(result.object.merchant).toBe("Swiggy");
    expect(result.object.amount).toBe(450);
  });
});
