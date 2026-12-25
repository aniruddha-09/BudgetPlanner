import { prisma } from "@/lib/prisma";
import { requireUserId, unauthorized, badRequest } from "@/lib/auth-guard";
import { preferencesSchema } from "@/lib/settings-schemas";
import { getUserPreferences } from "@/server/preferences";

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return unauthorized();
  const prefs = await getUserPreferences(userId);
  if (!prefs) return unauthorized();
  return Response.json(prefs);
}

export async function PATCH(request: Request) {
  const userId = await requireUserId();
  if (!userId) return unauthorized();

  const parsed = preferencesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return badRequest("Invalid preferences", parsed.error.flatten());
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
      ...(parsed.data.currency ? { currency: parsed.data.currency } : {}),
      ...(parsed.data.monthlyIncomeTarget !== undefined
        ? { monthlyIncomeTarget: parsed.data.monthlyIncomeTarget }
        : {}),
      ...(parsed.data.savingsGoalPercent !== undefined
        ? { savingsGoalPercent: parsed.data.savingsGoalPercent }
        : {}),
      ...(parsed.data.themePreference ? { themePreference: parsed.data.themePreference } : {}),
    },
  });

  if (parsed.data.currency) {
    await prisma.monthlyBriefing.deleteMany({ where: { userId } });
  }

  return Response.json(await getUserPreferences(userId));
}
