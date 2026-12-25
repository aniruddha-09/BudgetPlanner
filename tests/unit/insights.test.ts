import { describe, expect, it } from "vitest";
import {
  budgetHealthScore,
  buildInsights,
  categoryAverageDelta,
  percentChange,
  projectedMonthEndSpend,
} from "@/lib/insights";

describe("percentChange", () => {
  it("returns the signed change against last month", () => {
    expect(percentChange(110, 100)).toBe(10);
    expect(percentChange(80, 100)).toBe(-20);
  });

  it("handles a zero baseline", () => {
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(50, 0)).toBe(100);
  });
});

describe("projectedMonthEndSpend", () => {
  it("extrapolates spend across the remaining days", () => {
    expect(projectedMonthEndSpend(10000, 10, 30)).toBe(30000);
  });
});

describe("budgetHealthScore", () => {
  it("scores unused budgets as healthy and overspend as weak", () => {
    expect(budgetHealthScore([{ spent: 4000, budget: 10000 }])).toBe(100);
    expect(budgetHealthScore([{ spent: 15000, budget: 10000 }])).toBeLessThan(70);
  });
});

describe("buildInsights", () => {
  it("reports category drift, budget risk, and savings-rate movement", () => {
    const insights = buildInsights({
      savingsRate: 42,
      previousSavingsRate: 36,
      dayOfMonth: 20,
      daysInMonth: 30,
      categories: [
        { name: "Dining", spent: 13200, average: 10000, budget: 12000 },
        { name: "Shopping", spent: 9000, average: 8800, budget: 7000 },
      ],
    });

    expect(insights.some((item) => item.title.includes("Savings rate up 6.0 pts"))).toBe(true);
    expect(insights.some((item) => item.title.includes("Dining is 32% above"))).toBe(true);
    expect(insights.some((item) => item.title.includes("Shopping budget"))).toBe(true);
  });
});

describe("categoryAverageDelta", () => {
  it("computes the percentage above the average", () => {
    expect(categoryAverageDelta(13200, 10000)).toBe(32);
  });
});
