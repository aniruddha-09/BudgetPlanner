import { generateObject } from "ai";
import { prisma } from "@/lib/prisma";
import { formatYearMonth, monthLabel, parseYearMonth } from "@/lib/dates";
import { briefingObjectSchema, type BriefingPayload } from "@/lib/ai-schemas";
import { buildFallbackBriefing } from "@/lib/ai-fallbacks";
import { aiAbortSignal, gatewayAvailable, getLanguageModel } from "@/lib/ai-model";
import { getMonthSnapshot } from "@/server/ai-tools";

function asInsights(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function getMonthlyBriefing(
  userId: string,
  monthParam?: string,
  regenerate = false,
): Promise<BriefingPayload> {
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
        source: cached.source === "model" ? "model" : "fallback",
        cached: true,
      };
    }
  }

  const snapshot = await getMonthSnapshot(userId, key);
  const overBudget = snapshot.budgets.items.find((item) => item.status === "over") ?? null;
  const fallback = buildFallbackBriefing({
    monthLabel: monthLabel(month),
    income: snapshot.income,
    spent: snapshot.spent,
    savingsRate: snapshot.savingsRate,
    previousSavingsRate: snapshot.previousSavingsRate,
    topCategory: snapshot.spending.items[0]
      ? { name: snapshot.spending.items[0].name, amount: snapshot.spending.items[0].amount }
      : undefined,
    overBudget: overBudget
      ? { name: overBudget.category, spent: overBudget.spent, budget: overBudget.budget }
      : null,
  });

  let insights = fallback.insights;
  let tip = fallback.tip;
  let source: "model" | "fallback" = "fallback";

  if (await gatewayAvailable()) {
    try {
      const result = await generateObject({
        model: getLanguageModel(),
        schema: briefingObjectSchema,
        abortSignal: aiAbortSignal(),
        prompt: [
          "Write a concise monthly money briefing for one person.",
          "Use only the figures provided. Amounts are Indian rupees.",
          "Return 3 or 4 short insights and one actionable tip.",
          JSON.stringify({
            month: monthLabel(month),
            income: snapshot.income,
            spent: snapshot.spent,
            savingsRate: snapshot.savingsRate,
            previousSavingsRate: snapshot.previousSavingsRate,
            categories: snapshot.spending.items.slice(0, 6),
            budgets: snapshot.budgets.items,
          }),
        ].join("\n"),
      });
      insights = result.object.insights;
      tip = result.object.tip;
      source = "model";
    } catch {
      source = "fallback";
    }
  }

  await prisma.monthlyBriefing.upsert({
    where: { userId_year_month: { userId, year: month.year, month: month.month } },
    create: {
      userId,
      year: month.year,
      month: month.month,
      insights,
      tip,
      source,
    },
    update: {
      insights,
      tip,
      source,
    },
  });

  return { month: key, insights, tip, source, cached: false };
}
