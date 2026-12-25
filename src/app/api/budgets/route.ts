import { prisma } from "@/lib/prisma";
import { budgetSchema, monthQuerySchema } from "@/lib/validations";
import { badRequest, requireUserId, unauthorized } from "@/lib/auth-guard";
import { listBudgets } from "@/server/budgets";
import { materializeRecurring } from "@/server/recurring";

export async function GET(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  await materializeRecurring(userId);

  const url = new URL(request.url);
  const parsed = monthQuerySchema.safeParse({
    month: url.searchParams.get("month") ?? undefined,
  });
  if (!parsed.success) {
    return badRequest("Invalid month", parsed.error.flatten());
  }

  const items = await listBudgets(userId, parsed.data.month);
  return Response.json({ items });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = budgetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid budget", parsed.error.flatten());
  }

  const category = await prisma.category.findFirst({
    where: { id: parsed.data.categoryId, userId, type: "EXPENSE" },
  });
  if (!category) {
    return badRequest("Choose an expense category from this account");
  }

  const budget = await prisma.budget.upsert({
    where: {
      userId_categoryId_year_month: {
        userId,
        categoryId: parsed.data.categoryId,
        year: parsed.data.year,
        month: parsed.data.month,
      },
    },
    update: { amount: parsed.data.amount },
    create: {
      userId,
      categoryId: parsed.data.categoryId,
      year: parsed.data.year,
      month: parsed.data.month,
      amount: parsed.data.amount,
    },
  });

  return Response.json(budget, { status: 201 });
}
