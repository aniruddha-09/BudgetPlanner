import { prisma } from "@/lib/prisma";
import { toAmount } from "@/lib/money";

export async function getUserPreferences(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      currency: true,
      monthlyIncomeTarget: true,
      savingsGoalPercent: true,
      themePreference: true,
      onboardingCompleted: true,
    },
  });
  if (!user) return null;
  return {
    ...user,
    monthlyIncomeTarget: user.monthlyIncomeTarget == null ? null : toAmount(user.monthlyIncomeTarget),
  };
}
