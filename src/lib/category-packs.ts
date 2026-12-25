import { DEFAULT_CATEGORIES, type DefaultCategory } from "@/lib/default-categories";

export const STUDENT_CATEGORIES: DefaultCategory[] = [
  { name: "Allowance", type: "INCOME", color: "#0f766e", icon: "briefcase" },
  { name: "Part-time", type: "INCOME", color: "#0369a1", icon: "laptop" },
  { name: "Food", type: "EXPENSE", color: "#c2410c", icon: "utensils" },
  { name: "Transport", type: "EXPENSE", color: "#1d4ed8", icon: "bus" },
  { name: "Education", type: "EXPENSE", color: "#1e40af", icon: "graduation-cap" },
  { name: "Entertainment", type: "EXPENSE", color: "#a21caf", icon: "clapperboard" },
  { name: "Shopping", type: "EXPENSE", color: "#7c3aed", icon: "shopping-bag" },
  { name: "Other", type: "EXPENSE", color: "#475569", icon: "circle-ellipsis" },
];

export const CATEGORY_PACKS = {
  blank: [] as DefaultCategory[],
  personal: DEFAULT_CATEGORIES,
  student: STUDENT_CATEGORIES,
} as const;

export type CategoryPackId = keyof typeof CATEGORY_PACKS;
