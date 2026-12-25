import { prisma } from "@/lib/prisma";
import { transactionQuerySchema, transactionSchema } from "@/lib/validations";
import { badRequest, requireUserId, unauthorized } from "@/lib/auth-guard";
import { parseISODate } from "@/lib/dates";
import {
  assertOwnedCategory,
  listTransactions,
  serializeTransaction,
} from "@/server/transactions";
import { materializeRecurring } from "@/server/recurring";

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  await materializeRecurring(userId);

  const url = new URL(request.url);
  const parsed = transactionQuerySchema.safeParse({
    month: url.searchParams.get("month") ?? undefined,
    categoryId: url.searchParams.get("categoryId") ?? undefined,
    type: url.searchParams.get("type") ?? undefined,
    search: url.searchParams.get("search") ?? undefined,
    page: url.searchParams.get("page") ?? 1,
    pageSize: url.searchParams.get("pageSize") ?? 10,
  });
  if (!parsed.success) {
    return badRequest("Invalid filters", parsed.error.flatten());
  }

  const result = await listTransactions(userId, parsed.data);
  return Response.json(result);
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = transactionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid transaction", parsed.error.flatten());
  }

  const category = await assertOwnedCategory(userId, parsed.data.categoryId, parsed.data.type);
  if (!category) {
    return badRequest("Category does not belong to this account");
  }

  const transaction = await prisma.transaction.create({
    data: {
      userId,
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

  return Response.json(serializeTransaction(transaction), { status: 201 });
}
