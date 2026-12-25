import { prisma } from "@/lib/prisma";
import { budgetSchema } from "@/lib/validations";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/auth-guard";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Budget not found");

  const parsed = budgetSchema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid budget", parsed.error.flatten());
  }

  const budget = await prisma.budget.update({
    where: { id },
    data: {
      amount: parsed.data.amount ?? existing.amount,
    },
  });
  return Response.json(budget);
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.budget.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Budget not found");

  await prisma.budget.delete({ where: { id } });
  return Response.json({ ok: true });
}
