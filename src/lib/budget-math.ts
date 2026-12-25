import { roundMoney } from "@/lib/money";

export type BudgetStatus = "ok" | "warning" | "over";

export type BudgetProgress = {
  spent: number;
  budget: number;
  remaining: number;
  ratio: number;
  percent: number;
  status: BudgetStatus;
};

export const BUDGET_WARNING_THRESHOLD = 0.8;

export function budgetProgress(spent: number, budget: number): BudgetProgress {
  const safeSpent = roundMoney(Math.max(0, spent));
  const safeBudget = roundMoney(Math.max(0, budget));
  const remaining = roundMoney(safeBudget - safeSpent);
  const ratio = safeBudget === 0 ? (safeSpent > 0 ? 1 : 0) : safeSpent / safeBudget;
  const percent = Math.round(ratio * 1000) / 10;

  let status: BudgetStatus = "ok";
  if (safeBudget > 0 && ratio > 1) {
    status = "over";
  } else if (safeBudget > 0 && ratio >= BUDGET_WARNING_THRESHOLD) {
    status = "warning";
  }

  return {
    spent: safeSpent,
    budget: safeBudget,
    remaining,
    ratio,
    percent,
    status,
  };
}

export function savingsRate(income: number, spent: number): number {
  if (income <= 0) {
    return 0;
  }
  return roundMoney(((income - spent) / income) * 100);
}

export function remainingBalance(income: number, spent: number): number {
  return roundMoney(income - spent);
}
