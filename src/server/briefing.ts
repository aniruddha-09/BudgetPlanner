import { prisma } from "@/lib/prisma";
import { formatYearMonth, monthLabel, parseYearMonth } from "@/lib/dates";
import { buildMonthlyBriefing } from "@/lib/briefing";
import { getMonthSnapshot } from "@/server/ledger-queries";
import { getUserPreferences } from "@/server/preferences";

function asInsights(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function getMonthlyBriefing(userId: string, monthParam?: string, regenerate = false) {
  const month = parseYearMonth(monthParam);
  const key = formatYearMonth(month);

  if (!regenerate) {
    const cached = await prisma.monthlyBriefing.findUnique({
      where: { userId_year_month: { userId, year: month.year, month: month.month } },
    });
    if (cached) {
      return {
        month: key,
        insights: asInsights(cached.insights),
        tip: cached.tip,
        cached: true,
      };
    }
  }

  const [snapshot, prefs] = await Promise.all([
    getMonthSnapshot(userId, key),
    getUserPreferences(userId),
  ]);
  const overBudget = snapshot.budgets.items.find((item) => item.status === "over") ?? null;
  const briefing = buildMonthlyBriefing({
    monthLabel: monthLabel(month),
    currency: prefs?.currency ?? "INR",
    income: snapshot.income,
    spent: snapshot.spent,
    savingsRate: snapshot.savingsRate,
    previousSavingsRate: snapshot.previousSavingsRate,
    savingsGoalPercent: prefs?.savingsGoalPercent ?? 20,
    topCategory: snapshot.spending.items[0]
      ? { name: snapshot.spending.items[0].name, amount: snapshot.spending.items[0].amount }
      : undefined,
    overBudget: overBudget
      ? { name: overBudget.category, spent: overBudget.spent, budget: overBudget.budget }
      : null,
  });

  await prisma.monthlyBriefing.upsert({
    where: { userId_year_month: { userId, year: month.year, month: month.month } },
    create: {
      userId,
      year: month.year,
      month: month.month,
      insights: briefing.insights,
      tip: briefing.tip,
      source: "computed",
    },
    update: {
      insights: briefing.insights,
      tip: briefing.tip,
      source: "computed",
    },
  });

  return { month: key, insights: briefing.insights, tip: briefing.tip, cached: false };
}
