import { z } from "zod";

export const yearMonthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "Use a YYYY-MM month");

export const spendingByCategoryInputSchema = z.object({
  month: yearMonthSchema.optional(),
});

export const budgetsInputSchema = z.object({
  month: yearMonthSchema.optional(),
});

export const transactionsToolInputSchema = z.object({
  month: yearMonthSchema.optional(),
  category: z.string().trim().max(40).optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  search: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(20).optional(),
});

export const monthlyTrendInputSchema = z.object({
  months: z.coerce.number().int().min(2).max(12).default(6),
});

export const quickAddObjectSchema = z.object({
  amount: z.number().positive().max(10_000_000),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.string().trim().min(1).max(40),
  merchant: z.string().trim().max(80).nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(200),
});

export const quickAddRequestSchema = z.object({
  text: z.string().trim().min(2).max(240),
});

export const suggestCategoryRequestSchema = z.object({
  text: z.string().trim().min(1).max(200),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
});

export const briefingRequestSchema = z.object({
  month: yearMonthSchema.optional(),
  regenerate: z.boolean().optional(),
});

export const briefingObjectSchema = z.object({
  insights: z.array(z.string().trim().min(8).max(220)).min(3).max(4),
  tip: z.string().trim().min(8).max(220),
});

export const chatRequestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(40),
});

export type QuickAddDraft = z.infer<typeof quickAddObjectSchema> & {
  categoryId: string;
  source: "model" | "fallback";
  confidence: number;
};

export type CategorySuggestion = {
  categoryId: string;
  categoryName: string;
  confidence: number;
  source: "model" | "fallback";
};

export type BriefingPayload = {
  month: string;
  insights: string[];
  tip: string;
  source: "model" | "fallback";
  cached: boolean;
};
