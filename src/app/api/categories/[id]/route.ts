import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validations";
import { badRequest, notFound, requireUserId, unauthorized } from "@/lib/auth-guard";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.category.findFirst({ where: { id, userId } });
  if (!existing) return notFound("Category not found");

  const parsed = categorySchema.partial().safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid category", parsed.error.flatten());
  }

  const category = await prisma.category.update({
    where: { id },
    data: parsed.data,
  });
  return Response.json(category);
}

export async function DELETE(_request: Request, { params }: Params) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const { id } = await params;

  const existing = await prisma.category.findFirst({
    where: { id, userId },
    include: { _count: { select: { transactions: true, recurring: true } } },
  });
  if (!existing) return notFound("Category not found");
  if (existing._count.transactions > 0 || existing._count.recurring > 0) {
    return Response.json(
      { error: "Move or delete transactions that use this category first" },
      { status: 409 },
    );
  }

  await prisma.category.delete({ where: { id } });
  return Response.json({ ok: true });
}
