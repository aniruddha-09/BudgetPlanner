import type { TransactionType } from "@/generated/prisma/client";

export type DefaultCategory = {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Salary", type: "INCOME", color: "#0f766e", icon: "briefcase" },
  { name: "Freelance", type: "INCOME", color: "#0369a1", icon: "laptop" },
  { name: "Investments", type: "INCOME", color: "#4338ca", icon: "trending-up" },
  { name: "Other income", type: "INCOME", color: "#64748b", icon: "plus-circle" },
  { name: "Housing", type: "EXPENSE", color: "#b45309", icon: "home" },
  { name: "Groceries", type: "EXPENSE", color: "#15803d", icon: "shopping-cart" },
  { name: "Transport", type: "EXPENSE", color: "#1d4ed8", icon: "bus" },
  { name: "Dining", type: "EXPENSE", color: "#c2410c", icon: "utensils" },
  { name: "Utilities", type: "EXPENSE", color: "#0e7490", icon: "zap" },
  { name: "Healthcare", type: "EXPENSE", color: "#be123c", icon: "heart-pulse" },
  { name: "Shopping", type: "EXPENSE", color: "#7c3aed", icon: "shopping-bag" },
  { name: "Entertainment", type: "EXPENSE", color: "#a21caf", icon: "clapperboard" },
  { name: "Education", type: "EXPENSE", color: "#1e40af", icon: "graduation-cap" },
  { name: "Other", type: "EXPENSE", color: "#475569", icon: "circle-ellipsis" },
];
