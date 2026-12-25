import { describe, expect, it } from "vitest";
import {
  budgetProgress,
  remainingBalance,
  savingsRate,
} from "@/lib/budget-math";

describe("budgetProgress", () => {
  it("marks spend under 80% as ok", () => {
    const result = budgetProgress(4000, 10000);
    expect(result.status).toBe("ok");
    expect(result.percent).toBe(40);
    expect(result.remaining).toBe(6000);
  });

  it("warns at 80% of the budget", () => {
    const result = budgetProgress(8000, 10000);
    expect(result.status).toBe("warning");
    expect(result.ratio).toBe(0.8);
  });

  it("alerts when spend exceeds the budget", () => {
    const result = budgetProgress(12500, 10000);
    expect(result.status).toBe("over");
    expect(result.remaining).toBe(-2500);
  });

  it("treats a zero budget with spend as fully used", () => {
    const result = budgetProgress(500, 0);
    expect(result.ratio).toBe(1);
    expect(result.status).toBe("ok");
  });
});

describe("savingsRate", () => {
  it("returns the share of income left after spending", () => {
    expect(savingsRate(85000, 63750)).toBe(25);
  });

  it("returns 0 when there is no income", () => {
    expect(savingsRate(0, 1200)).toBe(0);
  });
});

describe("remainingBalance", () => {
  it("subtracts spending from income", () => {
    expect(remainingBalance(85000, 41230.5)).toBe(43769.5);
  });
});
