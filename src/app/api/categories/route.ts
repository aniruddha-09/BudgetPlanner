import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validations";
import { badRequest, requireUserId, unauthorized } from "@/lib/auth-guard";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const categories = await prisma.category.findMany({
    where: { userId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  return Response.json({ items: categories });
}

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = categorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid category", parsed.error.flatten());
  }

  try {
    const category = await prisma.category.create({
      data: { ...parsed.data, userId },
    });
    return Response.json(category, { status: 201 });
  } catch {
    return Response.json({ error: "A category with this name already exists" }, { status: 409 });
  }
}
