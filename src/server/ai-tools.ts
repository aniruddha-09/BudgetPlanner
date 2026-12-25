import { tool } from "ai";
import { prisma } from "@/lib/prisma";
import {
  addMonths,
  endOfMonth,
  formatYearMonth,
  lastNMonths,
  parseYearMonth,
  startOfMonth,
  toISODate,
} from "@/lib/dates";
import { toAmount } from "@/lib/money";
import {
  budgetsInputSchema,
  monthlyTrendInputSchema,
  spendingByCategoryInputSchema,
  transactionsToolInputSchema,
} from "@/lib/ai-schemas";
import { listBudgets } from "@/server/budgets";

export async function getSpendingByCategory(userId: string, monthParam?: string) {
  const month = parseYearMonth(monthParam);
  const rows = await prisma.transaction.groupBy({
    by: ["categoryId"],
    where: {
      userId,
      type: "EXPENSE",
      date: { gte: startOfMonth(month), lte: endOfMonth(month) },
    },
    _sum: { amount: true },
  });

  const categories = await prisma.category.findMany({
    where: { userId, id: { in: rows.map((row) => row.categoryId) } },
    select: { id: true, name: true, color: true },
  });
  const byId = new Map(categories.map((category) => [category.id, category]));

  return {
    month: formatYearMonth(month),
    items: rows
      .map((row) => ({
        categoryId: row.categoryId,
        name: byId.get(row.categoryId)?.name ?? "Unknown",
        color: byId.get(row.categoryId)?.color ?? "#64748b",
        amount: toAmount(row._sum.amount),
      }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export async function getBudgetsForMonth(userId: string, monthParam?: string) {
  const items = await listBudgets(userId, monthParam);
  return {
    month: formatYearMonth(parseYearMonth(monthParam)),
    items: items.map((item) => ({
      category: item.category.name,
      budget: item.amount,
      spent: item.progress.spent,
      remaining: item.progress.remaining,
      percent: item.progress.percent,
      status: item.progress.status,
    })),
  };
}

export async function getTransactionsForTool(
  userId: string,
  filters: {
    month?: string;
    category?: string;
    type?: "INCOME" | "EXPENSE";
    search?: string;
    limit?: number;
  },
) {
  const month = filters.month ? parseYearMonth(filters.month) : null;
  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      ...(filters.type ? { type: filters.type } : {}),
      ...(month ? { date: { gte: startOfMonth(month), lte: endOfMonth(month) } } : {}),
      ...(filters.category
        ? { category: { name: { equals: filters.category, mode: "insensitive" } } }
        : {}),
      ...(filters.search
        ? {
            OR: [
              { note: { contains: filters.search, mode: "insensitive" } },
              { category: { name: { contains: filters.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: { category: { select: { name: true } } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: filters.limit ?? 8,
  });

  return {
    items: rows.map((row) => ({
      date: toISODate(row.date),
      type: row.type,
      amount: toAmount(row.amount),
      category: row.category.name,
      note: row.note,
    })),
  };
}

export async function getMonthlyTrend(userId: string, months = 6) {
  const window = lastNMonths(Math.min(12, Math.max(2, months)));
  const from = startOfMonth(window[0]);
  const to = endOfMonth(window[window.length - 1]);
  const rows = await prisma.transaction.findMany({
    where: { userId, date: { gte: from, lte: to } },
    select: { date: true, type: true, amount: true },
  });

  return {
    items: window.map((month) => {
      const key = formatYearMonth(month);
      const inMonth = rows.filter((row) => toISODate(row.date).startsWith(key));
      const income = inMonth
        .filter((row) => row.type === "INCOME")
        .reduce((sum, row) => sum + toAmount(row.amount), 0);
      const spent = inMonth
        .filter((row) => row.type === "EXPENSE")
        .reduce((sum, row) => sum + toAmount(row.amount), 0);
      return { month: key, income, spent, net: income - spent };
    }),
  };
}

export function createBudgetTools(userId: string) {
  return {
    getSpendingByCategory: tool({
      description: "Return the signed-in user's expense totals by category for a month.",
      inputSchema: spendingByCategoryInputSchema,
      execute: async ({ month }) => getSpendingByCategory(userId, month),
    }),
    getBudgets: tool({
      description: "Return the signed-in user's category budgets and spend for a month.",
      inputSchema: budgetsInputSchema,
      execute: async ({ month }) => getBudgetsForMonth(userId, month),
    }),
    getTransactions: tool({
      description: "Return a short list of the signed-in user's transactions.",
      inputSchema: transactionsToolInputSchema,
      execute: async (filters) => getTransactionsForTool(userId, filters),
    }),
    getMonthlyTrend: tool({
      description: "Return income, spending, and net cash flow for the last N months.",
      inputSchema: monthlyTrendInputSchema,
      execute: async ({ months }) => getMonthlyTrend(userId, months),
    }),
  };
}

export async function getMonthSnapshot(userId: string, monthParam?: string) {
  const month = parseYearMonth(monthParam);
  const previous = addMonths(month, -1);
  const [current, prior, spending, budgets] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, date: { gte: startOfMonth(month), lte: endOfMonth(month) } },
      include: { category: true },
    }),
    prisma.transaction.findMany({
      where: { userId, date: { gte: startOfMonth(previous), lte: endOfMonth(previous) } },
    }),
    getSpendingByCategory(userId, formatYearMonth(month)),
    getBudgetsForMonth(userId, formatYearMonth(month)),
  ]);

  const income = current.filter((row) => row.type === "INCOME").reduce((sum, row) => sum + toAmount(row.amount), 0);
  const spent = current.filter((row) => row.type === "EXPENSE").reduce((sum, row) => sum + toAmount(row.amount), 0);
  const previousIncome = prior.filter((row) => row.type === "INCOME").reduce((sum, row) => sum + toAmount(row.amount), 0);
  const previousSpent = prior.filter((row) => row.type === "EXPENSE").reduce((sum, row) => sum + toAmount(row.amount), 0);

  return {
    month,
    income,
    spent,
    savingsRate: income <= 0 ? 0 : ((income - spent) / income) * 100,
    previousSavingsRate: previousIncome <= 0 ? 0 : ((previousIncome - previousSpent) / previousIncome) * 100,
    spending,
    budgets,
  };
}
