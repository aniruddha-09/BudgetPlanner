import { describe, expect, it } from "vitest";
import {
  budgetSchema,
  loginSchema,
  recurringSchema,
  signupSchema,
  transactionSchema,
} from "@/lib/validations";
import { formatINR } from "@/lib/money";
import { transactionsToCsv } from "@/lib/csv";

describe("signupSchema", () => {
  it("accepts a valid account payload", () => {
    const result = signupSchema.parse({
      name: "Asha Rao",
      email: "Asha@Example.com",
      password: "Demo@1234",
    });
    expect(result.email).toBe("asha@example.com");
  });

  it("rejects a short password", () => {
    const result = signupSchema.safeParse({
      name: "Asha Rao",
      email: "asha@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires a password", () => {
    const result = loginSchema.safeParse({
      email: "demo@budgetplanner.app",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("transactionSchema", () => {
  it("rejects a non-positive amount", () => {
    const result = transactionSchema.safeParse({
      type: "EXPENSE",
      amount: 0,
      date: "2026-12-01",
      categoryId: "cat_1",
    });
    expect(result.success).toBe(false);
  });

  it("accepts a complete expense", () => {
    const result = transactionSchema.parse({
      type: "EXPENSE",
      amount: "1499.50",
      date: "2026-12-01",
      categoryId: "cat_1",
      note: "Weekly groceries",
    });
    expect(result.amount).toBe(1499.5);
  });
});

describe("budgetSchema", () => {
  it("rejects an invalid month", () => {
    const result = budgetSchema.safeParse({
      categoryId: "cat_1",
      year: 2026,
      month: 13,
      amount: 8000,
    });
    expect(result.success).toBe(false);
  });
});

describe("recurringSchema", () => {
  it("rejects an end date before the start date", () => {
    const result = recurringSchema.safeParse({
      type: "EXPENSE",
      amount: 649,
      categoryId: "cat_1",
      frequency: "MONTHLY",
      startDate: "2026-12-01",
      endDate: "2026-11-01",
    });
    expect(result.success).toBe(false);
  });
});

describe("formatINR", () => {
  it("uses Indian grouping", () => {
    expect(formatINR(123456.7)).toContain("1,23,456.70");
  });
});

describe("transactionsToCsv", () => {
  it("escapes commas and quotes in notes", () => {
    const csv = transactionsToCsv([
      {
        date: "2026-12-01",
        type: "EXPENSE",
        category: "Dining",
        amount: 850,
        note: 'Cafe, "Blue Tokai"',
      },
    ]);
    expect(csv).toContain('"Cafe, ""Blue Tokai"""');
  });
});
