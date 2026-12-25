import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/validations";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/auth-guard";
import { parseISODate } from "@/lib/dates";
import { assertOwnedCategory, serializeTransaction } from "@/server/transactions";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const transaction = await prisma.transaction.findFirst({
    where: { id, userId },
    include: {
      category: { select: { id: true, name: true, color: true, icon: true, type: true } },
    },
  });
  if (!transaction) return notFound("Transaction not found");
  return Response.json(serializeTransaction(transaction));
}

export async function PATCH(request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Transaction not found");

  const parsed = transactionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid transaction", parsed.error.flatten());
  }

  const category = await assertOwnedCategory(userId, parsed.data.categoryId, parsed.data.type);
  if (!category) {
    return badRequest("Category does not belong to this account");
  }

  const transaction = await prisma.transaction.update({
    where: { id },
    data: {
      categoryId: parsed.data.categoryId,
      type: parsed.data.type,
      amount: parsed.data.amount,
      date: parseISODate(parsed.data.date),
      note: parsed.data.note || null,
    },
    include: {
      category: { select: { id: true, name: true, color: true, icon: true, type: true } },
    },
  });

  return Response.json(serializeTransaction(transaction));
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Transaction not found");

  await prisma.transaction.delete({ where: { id } });
  return Response.json({ ok: true });
}
