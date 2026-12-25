import { prisma } from "@/lib/prisma";
import { budgetProgress } from "@/lib/budget-math";
import { endOfMonth, parseYearMonth, startOfMonth } from "@/lib/dates";
import { toAmount } from "@/lib/money";

export async function listBudgets(userId: string, monthParam?: string) {
  const month = parseYearMonth(monthParam);
  const [budgets, expenses] = await Promise.all([
    prisma.budget.findMany({
      where: { userId, year: month.year, month: month.month },
      include: { category: true },
      orderBy: { category: { name: "asc" } },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        userId,
        type: "EXPENSE",
        date: { gte: startOfMonth(month), lte: endOfMonth(month) },
      },
      _sum: { amount: true },
    }),
  ]);

  const spentByCategory = new Map(
    expenses.map((row) => [row.categoryId, toAmount(row._sum.amount)]),
  );

  return budgets.map((budget) => ({
    id: budget.id,
    categoryId: budget.categoryId,
    year: budget.year,
    month: budget.month,
    amount: toAmount(budget.amount),
    category: {
      id: budget.category.id,
      name: budget.category.name,
      color: budget.category.color,
      icon: budget.category.icon,
    },
    progress: budgetProgress(spentByCategory.get(budget.categoryId) ?? 0, toAmount(budget.amount)),
  }));
}
