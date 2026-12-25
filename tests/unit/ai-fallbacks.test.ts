import { describe, expect, it } from "vitest";
import {
  buildFallbackBriefing,
  buildFallbackChatAnswer,
  parseQuickAddText,
  suggestCategoryFromText,
} from "@/lib/ai-fallbacks";
import {
  briefingObjectSchema,
  quickAddObjectSchema,
  transactionsToolInputSchema,
} from "@/lib/ai-schemas";

const categories = [
  { id: "sal", name: "Salary", type: "INCOME" as const },
  { id: "din", name: "Dining", type: "EXPENSE" as const },
  { id: "gro", name: "Groceries", type: "EXPENSE" as const },
  { id: "oth", name: "Other", type: "EXPENSE" as const },
];

describe("quick add fallback parser", () => {
  it("parses an expense phrase with a merchant and yesterday", () => {
    const parsed = parseQuickAddText("450 on swiggy yesterday", categories, new Date("2026-12-25T00:00:00Z"));
    expect(parsed).toMatchObject({
      amount: 450,
      type: "EXPENSE",
      categoryName: "Dining",
      date: "2026-12-24",
    });
  });

  it("parses salary income on the first of the month", () => {
    const parsed = parseQuickAddText("got salary 85000 on 1st", categories, new Date("2026-12-25T00:00:00Z"));
    expect(parsed).toMatchObject({
      amount: 85000,
      type: "INCOME",
      categoryName: "Salary",
      date: "2026-12-01",
    });
  });

  it("returns null when no amount is present", () => {
    expect(parseQuickAddText("coffee with friends", categories)).toBeNull();
  });
});

describe("category fallback", () => {
  it("maps grocery keywords with high confidence", () => {
    const suggestion = suggestCategoryFromText("blinkit weekly groceries", categories, "EXPENSE");
    expect(suggestion?.category.name).toBe("Groceries");
    expect(suggestion?.confidence).toBeGreaterThan(0.7);
  });
});

describe("briefing and chat fallbacks", () => {
  it("builds four insights and a tip from computed figures", () => {
    const briefing = buildFallbackBriefing({
      monthLabel: "December 2026",
      income: 85000,
      spent: 42000,
      savingsRate: 50.6,
      previousSavingsRate: 44,
      topCategory: { name: "Groceries", amount: 9200 },
      overBudget: { name: "Groceries", spent: 9200, budget: 8000 },
    });
    expect(briefing.insights).toHaveLength(4);
    expect(briefing.tip).toMatch(/Groceries/i);
  });

  it("answers an overspend question from budget rows", () => {
    const answer = buildFallbackChatAnswer({
      question: "Where did I overspend this month?",
      monthLabel: "December 2026",
      spent: 42000,
      income: 85000,
      topCategories: [{ name: "Groceries", amount: 9200 }],
      overBudgets: [{ name: "Groceries", spent: 9200, budget: 8000 }],
    });
    expect(answer).toContain("Groceries");
    expect(answer).toContain("Offline insights");
  });
});

describe("AI zod schemas", () => {
  it("accepts a structured quick-add object", () => {
    const parsed = quickAddObjectSchema.parse({
      amount: 450,
      type: "EXPENSE",
      category: "Dining",
      merchant: "Swiggy",
      date: "2026-12-24",
      note: "Swiggy",
    });
    expect(parsed.amount).toBe(450);
  });

  it("rejects a tool limit above 20", () => {
    expect(transactionsToolInputSchema.safeParse({ limit: 50 }).success).toBe(false);
  });

  it("requires three briefing insights", () => {
    expect(briefingObjectSchema.safeParse({ insights: ["Too short"], tip: "Save more this month." }).success).toBe(
      false,
    );
  });
});
