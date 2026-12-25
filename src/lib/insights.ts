import { formatMoney, roundMoney } from "@/lib/money";

export type InsightTone = "positive" | "warning" | "danger" | "neutral";

export type Insight = {
  id: string;
  title: string;
  detail: string;
  tone: InsightTone;
};

export function percentChange(current: number, previous: number): number {
  if (previous === 0) {
    return current === 0 ? 0 : 100;
  }
  return roundMoney(((current - previous) / Math.abs(previous)) * 100);
}

export function categoryAverageDelta(current: number, average: number): number {
  if (average === 0) {
    return current === 0 ? 0 : 100;
  }
  return roundMoney(((current - average) / average) * 100);
}

export function projectedMonthEndSpend(spent: number, dayOfMonth: number, daysInMonth: number): number {
  if (dayOfMonth <= 0) {
    return spent;
  }
  return roundMoney((spent / dayOfMonth) * daysInMonth);
}

export function budgetHealthScore(
  items: { spent: number; budget: number }[],
): number {
  if (items.length === 0) {
    return 100;
  }

  const scores = items.map(({ spent, budget }) => {
    if (budget <= 0) {
      return spent > 0 ? 40 : 100;
    }
    const utilisation = spent / budget;
    if (utilisation <= 0.8) return 100;
    if (utilisation <= 1) return roundMoney(100 - (utilisation - 0.8) * 150);
    return Math.max(0, roundMoney(70 - (utilisation - 1) * 80));
  });

  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

export function buildInsights(input: {
  savingsRate: number;
  previousSavingsRate: number;
  dayOfMonth: number;
  daysInMonth: number;
  categories: {
    name: string;
    spent: number;
    average: number;
    budget: number | null;
  }[];
  currency?: string;
}): Insight[] {
  const money = (value: number) => formatMoney(value, input.currency ?? "INR");
  const insights: Insight[] = [];
  const savingsDelta = roundMoney(input.savingsRate - input.previousSavingsRate);

  if (Math.abs(savingsDelta) >= 1) {
    insights.push({
      id: "savings-rate",
      title:
        savingsDelta > 0
          ? `Savings rate up ${savingsDelta.toFixed(1)} pts`
          : `Savings rate down ${Math.abs(savingsDelta).toFixed(1)} pts`,
      detail: `This month is at ${input.savingsRate.toFixed(1)}% versus ${input.previousSavingsRate.toFixed(1)}% last month.`,
      tone: savingsDelta > 0 ? "positive" : "warning",
    });
  }

  for (const category of input.categories) {
    const delta = categoryAverageDelta(category.spent, category.average);
    if (category.average > 0 && Math.abs(delta) >= 15) {
      insights.push({
        id: `avg-${category.name}`,
        title:
          delta > 0
            ? `${category.name} is ${delta.toFixed(0)}% above your 3-month average`
            : `${category.name} is ${Math.abs(delta).toFixed(0)}% below your 3-month average`,
        detail: `Spent ${money(category.spent)} this month against a recent average of ${money(category.average)}.`,
        tone: delta > 0 ? "warning" : "positive",
      });
    }

    if (category.budget && category.budget > 0) {
      const projected = projectedMonthEndSpend(
        category.spent,
        input.dayOfMonth,
        input.daysInMonth,
      );
      const overshoot = roundMoney(projected - category.budget);
      if (overshoot > 0) {
        insights.push({
          id: `budget-${category.name}`,
          title: `Projected to exceed ${category.name} budget`,
          detail: `At the current pace, ${category.name} may finish ${money(overshoot)} over the monthly limit.`,
          tone: "danger",
        });
      }
    }
  }

  return insights.slice(0, 6);
}
