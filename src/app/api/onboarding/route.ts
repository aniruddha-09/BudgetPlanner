import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { onboardingSchema } from "@/lib/settings-schemas";
import { CATEGORY_PACKS } from "@/lib/category-packs";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = onboardingSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid setup details", parsed.error.flatten());
  }

  const packCategories = parsed.data.categories?.length
    ? parsed.data.categories
    : CATEGORY_PACKS[parsed.data.pack];
  const existingTransactions = await prisma.transaction.count({ where: { userId } });

  await prisma.$transaction(async (tx) => {
    if (existingTransactions === 0) {
      await tx.budget.deleteMany({ where: { userId } });
      await tx.category.deleteMany({ where: { userId } });
    }
    if (existingTransactions === 0 && packCategories.length > 0) {
      await tx.category.createMany({
        data: packCategories.map((category) => ({
          ...category,
          userId,
          isDefault: parsed.data.pack !== "blank",
        })),
      });
    }

    const created = await tx.category.findMany({ where: { userId } });
    const now = new Date();
    if (parsed.data.budgets?.length) {
      for (const budget of parsed.data.budgets) {
        const category = created.find(
          (item) => item.name.toLowerCase() === budget.categoryName.toLowerCase() && item.type === "EXPENSE",
        );
        if (!category) continue;
        await tx.budget.upsert({
          where: {
            userId_categoryId_year_month: {
              userId,
              categoryId: category.id,
              year: now.getFullYear(),
              month: now.getMonth() + 1,
            },
          },
          create: {
            userId,
            categoryId: category.id,
            year: now.getFullYear(),
            month: now.getMonth() + 1,
            amount: budget.amount,
          },
          update: { amount: budget.amount },
        });
      }
    }

    await tx.user.update({
      where: { id: userId },
      data: {
        name: parsed.data.name,
        currency: parsed.data.currency,
        monthlyIncomeTarget: parsed.data.monthlyIncomeTarget ?? null,
        savingsGoalPercent: parsed.data.savingsGoalPercent,
        onboardingCompleted: true,
      },
    });
  });

  return Response.json({ ok: true });
}
