import { formatMoney } from "@/lib/money";

export function buildMonthlyBriefing(input: {
  monthLabel: string;
  currency: string;
  income: number;
  spent: number;
  savingsRate: number;
  previousSavingsRate: number;
  savingsGoalPercent: number;
  topCategory?: { name: string; amount: number };
  overBudget?: { name: string; spent: number; budget: number } | null;
}): { insights: string[]; tip: string } {
  const money = (value: number) => formatMoney(value, input.currency);
  const insights = [
    `${input.monthLabel}: income ${money(input.income)}, spending ${money(input.spent)}.`,
    `Savings rate is ${input.savingsRate.toFixed(1)}% versus ${input.previousSavingsRate.toFixed(1)}% last month. Your goal is ${input.savingsGoalPercent.toFixed(0)}%.`,
  ];

  if (input.topCategory) {
    insights.push(`${input.topCategory.name} is the largest spend at ${money(input.topCategory.amount)}.`);
  } else {
    insights.push("No expense categories have activity yet this month.");
  }

  if (input.overBudget) {
    insights.push(
      `${input.overBudget.name} is over budget: ${money(input.overBudget.spent)} of ${money(input.overBudget.budget)}.`,
    );
  } else if (input.income === 0 && input.spent === 0) {
    insights.push("Add your first transaction to unlock a fuller monthly briefing.");
  } else {
    insights.push("No category is currently over its monthly budget.");
  }

  const tip = input.overBudget
    ? `Pause discretionary ${input.overBudget.name.toLowerCase()} spend until the category is back under ${money(input.overBudget.budget)}.`
    : input.savingsRate < input.savingsGoalPercent && input.topCategory
      ? `Trim ${input.topCategory.name} this month to move closer to your ${input.savingsGoalPercent.toFixed(0)}% savings goal.`
      : input.topCategory
        ? `Keep ${input.topCategory.name} within a weekly cap so this month's savings rate stays on track.`
        : "Add a few transactions so the next briefing can compare real spending patterns.";

  return { insights: insights.slice(0, 4), tip };
}
