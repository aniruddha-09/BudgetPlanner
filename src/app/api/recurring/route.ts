import { prisma } from "@/lib/prisma";
import { recurringSchema } from "@/lib/validations";
import { badRequest, requireUserId, unauthorized } from "@/lib/auth-guard";
import { parseISODate } from "@/lib/dates";
import { assertOwnedCategory } from "@/server/transactions";
import { materializeRecurring, serializeRecurring } from "@/server/recurring";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  await materializeRecurring(userId);

  const items = await prisma.recurringTransaction.findMany({
    where: { userId },
    include: { category: { select: { id: true, name: true, color: true, icon: true } } },
    orderBy: { createdAt: "desc" },
  });
  return Response.json({ items: items.map(serializeRecurring) });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = recurringSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid recurring transaction", parsed.error.flatten());
  }

  const category = await assertOwnedCategory(userId, parsed.data.categoryId, parsed.data.type);
  if (!category) {
    return badRequest("Category does not belong to this account");
  }

  const created = await prisma.recurringTransaction.create({
    data: {
      userId,
      categoryId: parsed.data.categoryId,
      type: parsed.data.type,
      amount: parsed.data.amount,
      note: parsed.data.note || null,
      frequency: parsed.data.frequency,
      startDate: parseISODate(parsed.data.startDate),
      endDate: parsed.data.endDate ? parseISODate(parsed.data.endDate) : null,
      active: parsed.data.active ?? true,
    },
    include: { category: { select: { id: true, name: true, color: true, icon: true } } },
  });

  await materializeRecurring(userId);
  return Response.json(serializeRecurring(created), { status: 201 });
}
