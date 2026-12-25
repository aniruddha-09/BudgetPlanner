import { formatYearMonth, monthLabel, parseYearMonth } from "@/lib/dates";
import { buildFallbackChatAnswer } from "@/lib/ai-fallbacks";
import { getMonthSnapshot, getSpendingByCategory } from "@/server/ai-tools";
import { addMonths } from "@/lib/dates";

export async function buildOfflineChatAnswer(userId: string, question: string) {
  const month = parseYearMonth(undefined);
  const snapshot = await getMonthSnapshot(userId, formatYearMonth(month));
  const groceryNow = snapshot.spending.items.find((item) => item.name === "Groceries")?.amount ?? 0;

  const previousMonths = [1, 2, 3].map((delta) => formatYearMonth(addMonths(month, -delta)));
  const groceryHistory = await Promise.all(
    previousMonths.map((value) => getSpendingByCategory(userId, value)),
  );
  const groceryAverage =
    groceryHistory.reduce(
      (sum, item) => sum + (item.items.find((row) => row.name === "Groceries")?.amount ?? 0),
      0,
    ) / groceryHistory.length;

  const text = buildFallbackChatAnswer({
    question,
    monthLabel: monthLabel(month),
    spent: snapshot.spent,
    income: snapshot.income,
    topCategories: snapshot.spending.items.map((item) => ({ name: item.name, amount: item.amount })),
    overBudgets: snapshot.budgets.items
      .filter((item) => item.status === "over")
      .map((item) => ({ name: item.category, spent: item.spent, budget: item.budget })),
    groceryNow,
    groceryAverage,
  });

  return {
    text,
    cards: [
      {
        title: "Spending by category",
        rows: snapshot.spending.items.slice(0, 4).map((item) => ({
          label: item.name,
          value: item.amount,
        })),
      },
    ],
    source: "fallback" as const,
  };
}
