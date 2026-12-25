import { prisma } from "@/lib/prisma";
import { budgetProgress, remainingBalance, savingsRate } from "@/lib/budget-math";
import {
  addMonths,
  endOfMonth,
  formatYearMonth,
  lastNMonths,
  parseYearMonth,
  startOfMonth,
  type YearMonth,
} from "@/lib/dates";
import { toAmount } from "@/lib/money";

export async function getDashboard(userId: string, monthParam?: string) {
  const month = parseYearMonth(monthParam);
  const from = startOfMonth(month);
  const to = endOfMonth(month);

  const [transactions, budgets] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, date: { gte: from, lte: to } },
      include: { category: true },
    }),
    prisma.budget.findMany({
      where: { userId, year: month.year, month: month.month },
      include: { category: true },
    }),
  ]);

  const income = transactions
    .filter((row) => row.type === "INCOME")
    .reduce((sum, row) => sum + toAmount(row.amount), 0);
  const spent = transactions
    .filter((row) => row.type === "EXPENSE")
    .reduce((sum, row) => sum + toAmount(row.amount), 0);

  const spendByCategoryMap = new Map<
    string,
    { id: string; name: string; color: string; amount: number }
  >();
  for (const row of transactions.filter((item) => item.type === "EXPENSE")) {
    const current = spendByCategoryMap.get(row.categoryId) ?? {
      id: row.category.id,
      name: row.category.name,
      color: row.category.color,
      amount: 0,
    };
    current.amount += toAmount(row.amount);
    spendByCategoryMap.set(row.categoryId, current);
  }
  const spendByCategory = [...spendByCategoryMap.values()].sort((a, b) => b.amount - a.amount);

  const budgetAlerts = budgets
    .map((budget) => {
      const categorySpent = spendByCategoryMap.get(budget.categoryId)?.amount ?? 0;
      const progress = budgetProgress(categorySpent, toAmount(budget.amount));
      return {
        id: budget.id,
        categoryId: budget.categoryId,
        categoryName: budget.category.name,
        color: budget.category.color,
        ...progress,
      };
    })
    .filter((item) => item.status !== "ok")
    .sort((a, b) => b.ratio - a.ratio);

  const trendMonths = lastNMonths(6, new Date(month.year, month.month - 1, 1));
  const trendStart = startOfMonth(trendMonths[0]);
  const trendEnd = endOfMonth(trendMonths[trendMonths.length - 1]);
  const trendRows = await prisma.transaction.findMany({
    where: { userId, date: { gte: trendStart, lte: trendEnd } },
    select: { type: true, amount: true, date: true },
  });

  const trend = trendMonths.map((item) => {
    const key = formatYearMonth(item);
    const monthRows = trendRows.filter((row) => formatYearMonth(dateToYearMonth(row.date)) === key);
    return {
      month: key,
      income: monthRows
        .filter((row) => row.type === "INCOME")
        .reduce((sum, row) => sum + toAmount(row.amount), 0),
      expense: monthRows
        .filter((row) => row.type === "EXPENSE")
        .reduce((sum, row) => sum + toAmount(row.amount), 0),
    };
  });

  return {
    month: formatYearMonth(month),
    totals: {
      income,
      spent,
      remaining: remainingBalance(income, spent),
      savingsRate: savingsRate(income, spent),
    },
    spendByCategory,
    topCategories: spendByCategory.slice(0, 5),
    budgetAlerts,
    trend,
    previousMonth: formatYearMonth(addMonths(month, -1)),
    nextMonth: formatYearMonth(addMonths(month, 1)),
  };
}

function dateToYearMonth(date: Date): YearMonth {
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
