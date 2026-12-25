import { prisma } from "@/lib/prisma";
import { recurringSchema } from "@/lib/validations";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/auth-guard";
import { parseISODate } from "@/lib/dates";
import { assertOwnedCategory } from "@/server/transactions";
import { materializeRecurring, serializeRecurring } from "@/server/recurring";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.recurringTransaction.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Recurring transaction not found");

  const parsed = recurringSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid recurring transaction", parsed.error.flatten());
  }

  const category = await assertOwnedCategory(userId, parsed.data.categoryId, parsed.data.type);
  if (!category) {
    return badRequest("Category does not belong to this account");
  }

  const updated = await prisma.recurringTransaction.update({
    where: { id },
    data: {
      categoryId: parsed.data.categoryId,
      type: parsed.data.type,
      amount: parsed.data.amount,
      note: parsed.data.note || null,
      frequency: parsed.data.frequency,
      startDate: parseISODate(parsed.data.startDate),
      endDate: parsed.data.endDate ? parseISODate(parsed.data.endDate) : null,
      active: parsed.data.active ?? existing.active,
    },
    include: { category: { select: { id: true, name: true, color: true, icon: true } } },
  });

  await materializeRecurring(userId);
  return Response.json(serializeRecurring(updated));
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.recurringTransaction.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Recurring transaction not found");

  await prisma.recurringTransaction.delete({ where: { id } });
  return Response.json({ ok: true });
}
