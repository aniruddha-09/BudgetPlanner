import { prisma } from "@/lib/prisma";
import { toAmount } from "@/lib/money";
import { endOfMonth, parseISODate, parseYearMonth, startOfMonth, toISODate } from "@/lib/dates";
import type { TransactionType } from "@/generated/prisma/client";

export type TransactionFilters = {
  month?: string;
  categoryId?: string;
  type?: TransactionType;
  search?: string;
  page: number;
  pageSize: number;
};

export function serializeTransaction(row: {
  id: string;
  type: string;
  amount: unknown;
  date: Date;
  note: string | null;
  category: { id: string; name: string; color: string; icon: string; type: string };
}) {
  return {
    id: row.id,
    type: row.type,
    amount: toAmount(row.amount),
    date: toISODate(row.date),
    note: row.note,
    category: row.category,
  };
}

export async function listTransactions(userId: string, filters: TransactionFilters) {
  const where: {
    userId: string;
    categoryId?: string;
    type?: TransactionType;
    date?: { gte: Date; lte: Date };
    OR?: Array<{ note?: { contains: string; mode: "insensitive" }; category?: { name: { contains: string; mode: "insensitive" } } }>;
  } = { userId };

  if (filters.month) {
    const yearMonth = parseYearMonth(filters.month);
    where.date = { gte: startOfMonth(yearMonth), lte: endOfMonth(yearMonth) };
  }
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.type) {
    where.type = filters.type;
  }
  if (filters.search) {
    where.OR = [
      { note: { contains: filters.search, mode: "insensitive" } },
      { category: { name: { contains: filters.search, mode: "insensitive" } } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, color: true, icon: true, type: true } },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
  ]);

  return {
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    items: rows.map(serializeTransaction),
  };
}

export async function assertOwnedCategory(userId: string, categoryId: string, type?: TransactionType) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, userId, ...(type ? { type } : {}) },
  });
  return category;
}

export { parseISODate };
