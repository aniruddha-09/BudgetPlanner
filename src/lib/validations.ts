import { z } from "zod";

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE"]);
export const recurrenceFrequencySchema = z.enum(["WEEKLY", "MONTHLY"]);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date");

const moneySchema = z.coerce
  .number()
  .positive("Amount must be greater than zero")
  .max(10_000_000, "Amount is too large")
  .refine((value) => Number.isFinite(value), "Enter a valid amount");

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(40),
  type: transactionTypeSchema,
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Pick a valid colour"),
  icon: z.string().trim().min(1).max(40),
});

export const transactionSchema = z.object({
  type: transactionTypeSchema,
  amount: moneySchema,
  date: isoDateSchema,
  categoryId: z.string().min(1, "Category is required"),
  note: z.string().trim().max(200).optional().nullable(),
});

export const transactionQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  categoryId: z.string().optional(),
  type: transactionTypeSchema.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const budgetSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  year: z.coerce.number().int().min(2000).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  amount: moneySchema,
});

export const recurringSchema = z
  .object({
    type: transactionTypeSchema,
    amount: moneySchema,
    categoryId: z.string().min(1, "Category is required"),
    note: z.string().trim().max(200).optional().nullable(),
    frequency: recurrenceFrequencySchema,
    startDate: isoDateSchema,
    endDate: isoDateSchema.optional().nullable(),
    active: z.boolean().optional(),
  })
  .refine(
    (value) => !value.endDate || value.endDate >= value.startDate,
    { message: "End date must be on or after the start date", path: ["endDate"] },
  );

export const monthQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type BudgetInput = z.infer<typeof budgetSchema>;
export type RecurringInput = z.infer<typeof recurringSchema>;
