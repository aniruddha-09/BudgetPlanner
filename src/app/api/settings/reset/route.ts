import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { resetSchema } from "@/lib/settings-schemas";

const DEMO_EMAIL = "demo@budgetplanner.app";

export async function POST(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = resetSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Type START FRESH to confirm", parsed.error.flatten());
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return unauthorized();
  if (user.email === DEMO_EMAIL) {
    return badRequest("The demo account cannot be reset from settings");
  }

  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId } }),
    prisma.budget.deleteMany({ where: { userId } }),
    prisma.recurringTransaction.deleteMany({ where: { userId } }),
    prisma.monthlyBriefing.deleteMany({ where: { userId } }),
    prisma.category.deleteMany({ where: { userId } }),
    prisma.user.update({
      where: { id: userId },
      data: { onboardingCompleted: parsed.data.restartOnboarding === false },
    }),
  ]);

  return Response.json({ ok: true, restartOnboarding: parsed.data.restartOnboarding !== false });
}
