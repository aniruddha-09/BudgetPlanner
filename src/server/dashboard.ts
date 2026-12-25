import { prisma } from "@/lib/prisma";
import { budgetProgress, remainingBalance, savingsRate } from "@/lib/budget-math";
import {
  addMonths,
  daysInMonth,
  endOfMonth,
  formatYearMonth,
  lastNMonths,
  parseYearMonth,
  startOfMonth,
  toISODate,
  type YearMonth,
} from "@/lib/dates";
import { buildInsights, budgetHealthScore, percentChange } from "@/lib/insights";
import { toAmount } from "@/lib/money";
import { getUserPreferences } from "@/server/preferences";

export async function getDashboard(userId: string, monthParam?: string) {
  const month = parseYearMonth(monthParam);
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const previous = addMonths(month, -1);
  const historyStart = startOfMonth(addMonths(month, -11));

  const [transactions, budgets, history, previousTransactions] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, date: { gte: from, lte: to } },
      include: { category: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.budget.findMany({
      where: { userId, year: month.year, month: month.month },
      include: { category: true },
    }),
    prisma.transaction.findMany({
      where: { userId, date: { gte: historyStart, lte: to } },
      include: { category: true },
    }),
    prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth(previous), lte: endOfMonth(previous) },
      },
    }),
  ]);

  const income = sumByType(transactions, "INCOME");
  const spent = sumByType(transactions, "EXPENSE");
  const previousIncome = sumByType(previousTransactions, "INCOME");
  const previousSpent = sumByType(previousTransactions, "EXPENSE");
  const previousRemaining = remainingBalance(previousIncome, previousSpent);
  const previousSavings = savingsRate(previousIncome, previousSpent);

  const spendByCategoryMap = new Map<
    string,
    { id: string; name: string; color: string; icon: string; amount: number }
  >();
  for (const row of transactions.filter((item) => item.type === "EXPENSE")) {
    const current = spendByCategoryMap.get(row.categoryId) ?? {
      id: row.category.id,
      name: row.category.name,
      color: row.category.color,
      icon: row.category.icon,
      amount: 0,
    };
    current.amount += toAmount(row.amount);
    spendByCategoryMap.set(row.categoryId, current);
  }
  const spendByCategory = [...spendByCategoryMap.values()].sort((a, b) => b.amount - a.amount);

  const budgetRows = budgets.map((budget) => {
    const categorySpent = spendByCategoryMap.get(budget.categoryId)?.amount ?? 0;
    const progress = budgetProgress(categorySpent, toAmount(budget.amount));
    return {
      id: budget.id,
      categoryId: budget.categoryId,
      categoryName: budget.category.name,
      color: budget.category.color,
      icon: budget.category.icon,
      ...progress,
    };
  });

  const budgetAlerts = budgetRows
    .filter((item) => item.status !== "ok")
    .sort((a, b) => b.ratio - a.ratio);

  const trendMonths = lastNMonths(12, new Date(month.year, month.month - 1, 1));
  const trend = trendMonths.map((item) => monthTotals(history, item));

  const sparkMonths = trend.slice(-6);
  const days = daysInMonth(month.year, month.month);
  const dailySpend = Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const amount = transactions
      .filter((row) => row.type === "EXPENSE" && row.date.getUTCDate() === day)
      .reduce((sum, row) => sum + toAmount(row.amount), 0);
    return { day, date: toISODate(new Date(Date.UTC(month.year, month.month - 1, day))), amount };
  });

  const totalBudget = budgetRows.reduce((sum, row) => sum + row.budget, 0);
  let cumulative = 0;
  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === month.year && today.getMonth() + 1 === month.month;
  const dayOfMonth = isCurrentMonth ? today.getDate() : days;
  const dailyRate = dayOfMonth > 0 ? spent / dayOfMonth : 0;
  const projectedMonthEnd = Math.round(dailyRate * days * 100) / 100;
  const burnDown = dailySpend.map((item) => {
    cumulative += item.amount;
    const pace = totalBudget === 0 ? 0 : (totalBudget / days) * item.day;
    return {
      day: item.day,
      actual: item.day <= dayOfMonth ? cumulative : null,
      budgetPace: pace,
      projected: item.day >= dayOfMonth ? dailyRate * item.day : null,
    };
  });

  const merchantMap = new Map<string, { name: string; amount: number; category: string; color: string }>();
  for (const row of transactions.filter((item) => item.type === "EXPENSE")) {
    const name = merchantName(row.note, row.category.name);
    const current = merchantMap.get(name) ?? {
      name,
      amount: 0,
      category: row.category.name,
      color: row.category.color,
    };
    current.amount += toAmount(row.amount);
    merchantMap.set(name, current);
  }
  const topMerchants = [...merchantMap.values()].sort((a, b) => b.amount - a.amount).slice(0, 6);

  const averages = new Map<string, number[]>();
  for (const item of lastNMonths(3, new Date(previous.year, previous.month - 1, 1))) {
    const monthSpend = history.filter(
      (row) =>
        row.type === "EXPENSE" &&
        row.date.getUTCFullYear() === item.year &&
        row.date.getUTCMonth() + 1 === item.month,
    );
    const byCategory = new Map<string, number>();
    for (const row of monthSpend) {
      byCategory.set(row.category.name, (byCategory.get(row.category.name) ?? 0) + toAmount(row.amount));
    }
    for (const [name, amount] of byCategory) {
      averages.set(name, [...(averages.get(name) ?? []), amount]);
    }
  }

  const prefs = await getUserPreferences(userId);
  const insights = buildInsights({
    savingsRate: savingsRate(income, spent),
    previousSavingsRate: previousSavings,
    dayOfMonth,
    daysInMonth: days,
    currency: prefs?.currency ?? "INR",
    categories: spendByCategory.map((category) => {
      const samples = averages.get(category.name) ?? [];
      const average =
        samples.length === 0 ? 0 : samples.reduce((sum, value) => sum + value, 0) / samples.length;
      const budget = budgetRows.find((row) => row.categoryId === category.id)?.budget ?? null;
      return { name: category.name, spent: category.amount, average, budget };
    }),
  });

  return {
    month: formatYearMonth(month),
    totals: {
      income,
      spent,
      remaining: remainingBalance(income, spent),
      savingsRate: savingsRate(income, spent),
    },
    deltas: {
      income: percentChange(income, previousIncome),
      spent: percentChange(spent, previousSpent),
      remaining: percentChange(remainingBalance(income, spent), previousRemaining),
      savingsRate: savingsRate(income, spent) - previousSavings,
    },
    sparklines: {
      income: sparkMonths.map((item) => item.income),
      spent: sparkMonths.map((item) => item.expense),
      remaining: sparkMonths.map((item) => item.income - item.expense),
      savingsRate: sparkMonths.map((item) =>
        item.income <= 0 ? 0 : ((item.income - item.expense) / item.income) * 100,
      ),
    },
    spendByCategory,
    topCategories: spendByCategory.slice(0, 5),
    budgetAlerts,
    budgets: budgetRows,
    trend,
    dailySpend,
    burnDown,
    projectedMonthEnd,
    totalBudget,
    topMerchants,
    recentTransactions: transactions.slice(0, 8).map((row) => ({
      id: row.id,
      type: row.type,
      amount: toAmount(row.amount),
      date: toISODate(row.date),
      note: row.note,
      category: {
        name: row.category.name,
        color: row.category.color,
        icon: row.category.icon,
      },
    })),
    insights,
    budgetHealth: budgetHealthScore(budgetRows.map((row) => ({ spent: row.spent, budget: row.budget }))),
    previousMonth: formatYearMonth(previous),
    nextMonth: formatYearMonth(addMonths(month, 1)),
  };
}

function sumByType(
  rows: { type: string; amount: unknown }[],
  type: "INCOME" | "EXPENSE",
) {
  return rows.filter((row) => row.type === type).reduce((sum, row) => sum + toAmount(row.amount), 0);
}

function monthTotals(
  rows: { type: string; amount: unknown; date: Date }[],
  month: YearMonth,
) {
  const monthRows = rows.filter(
    (row) => row.date.getUTCFullYear() === month.year && row.date.getUTCMonth() + 1 === month.month,
  );
  const income = sumByType(monthRows, "INCOME");
  const expense = sumByType(monthRows, "EXPENSE");
  return {
    month: formatYearMonth(month),
    income,
    expense,
    net: income - expense,
  };
}

function merchantName(note: string | null, fallback: string) {
  if (!note) return fallback;
  return note.split("·")[0]?.trim() || fallback;
}
