import { prisma } from "@/lib/prisma";
import { dueOccurrences } from "@/lib/recurrence";
import { parseISODate, toISODate, todayUTC } from "@/lib/dates";
import { toAmount } from "@/lib/money";

export async function materializeRecurring(userId: string, asOf = todayUTC()) {
  const rules = await prisma.recurringTransaction.findMany({
    where: { userId, active: true },
  });

  for (const rule of rules) {
    const dates = dueOccurrences(
      {
        frequency: rule.frequency,
        startDate: rule.startDate,
        endDate: rule.endDate,
      },
      asOf,
    );

    if (dates.length === 0) {
      continue;
    }

    const existing = await prisma.transaction.findMany({
      where: {
        userId,
        recurringId: rule.id,
        date: { in: dates.map(parseISODate) },
      },
      select: { date: true },
    });
    const existingDates = new Set(existing.map((row) => toISODate(row.date)));
    const missing = dates.filter((date) => !existingDates.has(date));

    if (missing.length > 0) {
      await prisma.transaction.createMany({
        data: missing.map((date) => ({
          userId,
          categoryId: rule.categoryId,
          type: rule.type,
          amount: rule.amount,
          date: parseISODate(date),
          note: rule.note,
          recurringId: rule.id,
        })),
        skipDuplicates: true,
      });
    }

    await prisma.recurringTransaction.update({
      where: { id: rule.id },
      data: { lastMaterializedOn: parseISODate(dates[dates.length - 1]) },
    });
  }
}

export function serializeRecurring(rule: {
  id: string;
  type: string;
  amount: unknown;
  note: string | null;
  frequency: string;
  startDate: Date;
  endDate: Date | null;
  active: boolean;
  category: { id: string; name: string; color: string; icon: string };
}) {
  return {
    id: rule.id,
    type: rule.type,
    amount: toAmount(rule.amount),
    note: rule.note,
    frequency: rule.frequency,
    startDate: toISODate(rule.startDate),
    endDate: rule.endDate ? toISODate(rule.endDate) : null,
    active: rule.active,
    category: rule.category,
  };
}
