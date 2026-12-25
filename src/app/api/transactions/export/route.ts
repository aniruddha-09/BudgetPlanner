import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized } from "@/lib/auth-guard";
import { transactionsToCsv } from "@/lib/csv";
import { toAmount } from "@/lib/money";
import { toISODate } from "@/lib/dates";
import { materializeRecurring } from "@/server/recurring";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  await materializeRecurring(userId);

  const rows = await prisma.transaction.findMany({
    where: { userId },
    include: { category: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });

  const csv = transactionsToCsv(
    rows.map((row) => ({
      date: toISODate(row.date),
      type: row.type,
      category: row.category.name,
      amount: toAmount(row.amount),
      note: row.note,
    })),
  );

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="transactions.csv"',
    },
  });
}
