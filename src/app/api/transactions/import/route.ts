import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { parseISODate } from "@/lib/dates";

function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  return lines.slice(1).map((line) => {
    const cells = line.match(/("([^"]|"")*"|[^,]+)/g)?.map((cell) => cell.replace(/^"|"$/g, "").replaceAll('""', '"')) ?? [];
    return {
      date: cells[0]?.trim() ?? "",
      type: cells[1]?.trim().toUpperCase() ?? "",
      category: cells[2]?.trim() ?? "",
      amount: Number(cells[3]),
      note: cells[4]?.trim() || null,
    };
  });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const text = await request.text();
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return badRequest("Upload a CSV with Date, Type, Category, Amount, and Note columns");
  }

  let imported = 0;
  for (const row of rows) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(row.amount) || row.amount <= 0) continue;
    if (row.type !== "INCOME" && row.type !== "EXPENSE") continue;
    let category = await prisma.category.findFirst({
      where: { userId, name: row.category, type: row.type },
    });
    if (!category) {
      category = await prisma.category.create({
        data: {
          userId,
          name: row.category || (row.type === "INCOME" ? "Other income" : "Other"),
          type: row.type,
          color: "#475569",
          icon: "circle-ellipsis",
        },
      });
    }
    await prisma.transaction.create({
      data: {
        userId,
        categoryId: category.id,
        type: row.type,
        amount: row.amount,
        date: parseISODate(row.date),
        note: row.note,
      },
    });
    imported += 1;
  }

  return Response.json({ imported });
}
