import { describe, expect, it } from "vitest";
import { parseAmount, parseDate, parseQuickAddText, suggestCategoryFromText } from "@/lib/quick-add";
import { buildMonthlyBriefing } from "@/lib/briefing";
import { formatMoney } from "@/lib/money";

const categories = [
  { id: "sal", name: "Salary", type: "INCOME" as const },
  { id: "din", name: "Dining", type: "EXPENSE" as const },
  { id: "gro", name: "Groceries", type: "EXPENSE" as const },
  { id: "trn", name: "Transport", type: "EXPENSE" as const },
  { id: "oth", name: "Other", type: "EXPENSE" as const },
];

describe("quick add parser", () => {
  it("parses currency symbols and thousands shorthand", () => {
    expect(parseAmount("₹1,200 on groceries")).toBe(1200);
    expect(parseAmount("$45.50 coffee")).toBe(45.5);
    expect(parseAmount("1.5k rent")).toBe(1500);
  });

  it("parses relative and named dates", () => {
    const today = new Date("2026-12-25T00:00:00Z");
    expect(parseDate("450 yesterday", today)).toBe("2026-12-24");
    expect(parseDate("got salary on 1st", today)).toBe("2026-12-01");
    expect(parseDate("Dec 15 dinner", today)).toBe("2026-12-15");
    expect(parseDate("uber last friday", today)).toBe("2026-12-18");
  });

  it("parses an expense phrase with a merchant", () => {
    const parsed = parseQuickAddText("450 on swiggy yesterday", categories, new Date("2026-12-25T00:00:00Z"));
    expect(parsed).toMatchObject({
      amount: 450,
      type: "EXPENSE",
      categoryName: "Dining",
      date: "2026-12-24",
    });
  });

  it("uses a history category when one is supplied", () => {
    const parsed = parseQuickAddText(
      "220 at corner shop",
      categories,
      new Date("2026-12-25T00:00:00Z"),
      categories[1],
    );
    expect(parsed?.categoryName).toBe("Dining");
    expect(parsed?.confidence).toBeGreaterThan(0.9);
  });
});

describe("category suggestion", () => {
  it("maps grocery keywords", () => {
    const suggestion = suggestCategoryFromText("blinkit weekly groceries", categories, "EXPENSE");
    expect(suggestion?.category.name).toBe("Groceries");
  });
});

describe("briefing and currency", () => {
  it("formats USD and writes a savings-goal briefing", () => {
    expect(formatMoney(45.5, "USD")).toContain("45.50");
    const briefing = buildMonthlyBriefing({
      monthLabel: "December 2026",
      currency: "USD",
      income: 4000,
      spent: 1800,
      savingsRate: 55,
      previousSavingsRate: 50,
      savingsGoalPercent: 20,
      topCategory: { name: "Food", amount: 420 },
    });
    expect(briefing.insights).toHaveLength(4);
    expect(briefing.insights[0]).toContain("$");
  });
});
