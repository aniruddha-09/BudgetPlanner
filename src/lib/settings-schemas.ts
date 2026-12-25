import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";

const currencyCodes = SUPPORTED_CURRENCIES.map((item) => item.code) as [string, ...string[]];

export const preferencesSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currency: z.enum(currencyCodes).optional(),
  monthlyIncomeTarget: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  savingsGoalPercent: z.coerce.number().min(0).max(90).optional(),
  themePreference: z.enum(["light", "dark", "system"]).optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  nextPassword: z.string().min(8).max(72),
});

export const emailSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
});

export const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80),
  currency: z.enum(currencyCodes),
  monthlyIncomeTarget: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  savingsGoalPercent: z.coerce.number().min(0).max(90),
  pack: z.enum(["blank", "personal", "student"]),
  categories: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(40),
        type: z.enum(["INCOME", "EXPENSE"]),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
        icon: z.string().trim().min(1).max(40),
      }),
    )
    .max(30)
    .optional(),
  budgets: z
    .array(
      z.object({
        categoryName: z.string().trim().min(1).max(40),
        amount: z.coerce.number().positive().max(10_000_000),
      }),
    )
    .optional(),
});

export const resetSchema = z.object({
  confirmation: z.literal("START FRESH"),
  restartOnboarding: z.boolean().optional(),
});
