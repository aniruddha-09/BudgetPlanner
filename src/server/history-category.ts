import { prisma } from "@/lib/prisma";
import type { LedgerCategory } from "@/lib/quick-add";

export async function suggestCategoryFromHistory(
  userId: string,
  text: string,
  categories: LedgerCategory[],
): Promise<LedgerCategory | null> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !/^\d/.test(token));
  if (tokens.length === 0) return null;

  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      OR: tokens.map((token) => ({ note: { contains: token, mode: "insensitive" } })),
    },
    select: { categoryId: true, note: true },
    take: 40,
    orderBy: { date: "desc" },
  });
  if (rows.length === 0) return null;

  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.categoryId, (counts.get(row.categoryId) ?? 0) + 1);
  }
  const winner = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return categories.find((category) => category.id === winner[0]) ?? null;
}
