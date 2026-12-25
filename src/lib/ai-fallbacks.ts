import { toISODate } from "@/lib/dates";
import { formatINR } from "@/lib/money";

export type FallbackCategory = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
};

export type ParsedQuickAdd = {
  amount: number;
  type: "INCOME" | "EXPENSE";
  categoryId: string;
  categoryName: string;
  merchant: string | null;
  date: string;
  note: string;
  confidence: number;
};

const KEYWORD_MAP: Array<{ keywords: string[]; category: string; type: "INCOME" | "EXPENSE" }> = [
  { keywords: ["salary", "payroll", "paycheck", "wage"], category: "Salary", type: "INCOME" },
  { keywords: ["freelance", "invoice", "client"], category: "Freelance", type: "INCOME" },
  { keywords: ["dividend", "interest", "investment", "sip"], category: "Investments", type: "INCOME" },
  { keywords: ["rent", "housing", "maintenance", "society"], category: "Housing", type: "EXPENSE" },
  { keywords: ["grocery", "groceries", "bigbasket", "blinkit", "zepto", "dmart", "supermarket"], category: "Groceries", type: "EXPENSE" },
  { keywords: ["uber", "ola", "metro", "fuel", "petrol", "diesel", "transport", "cab", "auto"], category: "Transport", type: "EXPENSE" },
  { keywords: ["swiggy", "zomato", "dining", "restaurant", "cafe", "coffee", "lunch", "dinner"], category: "Dining", type: "EXPENSE" },
  { keywords: ["electricity", "wifi", "broadband", "water bill", "gas", "utility", "utilities"], category: "Utilities", type: "EXPENSE" },
  { keywords: ["pharmacy", "doctor", "hospital", "clinic", "medicine", "health"], category: "Healthcare", type: "EXPENSE" },
  { keywords: ["amazon", "flipkart", "myntra", "shopping", "clothes"], category: "Shopping", type: "EXPENSE" },
  { keywords: ["netflix", "spotify", "movie", "cinema", "entertainment"], category: "Entertainment", type: "EXPENSE" },
  { keywords: ["course", "tuition", "udemy", "education", "school"], category: "Education", type: "EXPENSE" },
];

const INCOME_HINTS = ["salary", "got", "received", "credited", "income", "freelance", "refund"];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function findCategory(
  categories: FallbackCategory[],
  name: string,
  type: "INCOME" | "EXPENSE",
) {
  const exact = categories.find(
    (category) => category.type === type && category.name.toLowerCase() === name.toLowerCase(),
  );
  if (exact) return exact;
  return categories.find((category) => category.type === type) ?? categories[0] ?? null;
}

export function suggestCategoryFromText(
  text: string,
  categories: FallbackCategory[],
  preferredType?: "INCOME" | "EXPENSE",
): { category: FallbackCategory; confidence: number } | null {
  if (categories.length === 0) return null;
  const haystack = normalize(text);
  if (!haystack) return null;

  let best: { category: FallbackCategory; score: number } | null = null;

  for (const category of categories) {
    if (preferredType && category.type !== preferredType) continue;
    const name = normalize(category.name);
    if (name && haystack.includes(name)) {
      const score = 0.92;
      if (!best || score > best.score) best = { category, score };
    }
  }

  for (const rule of KEYWORD_MAP) {
    if (preferredType && rule.type !== preferredType) continue;
    const hit = rule.keywords.find((keyword) => haystack.includes(keyword));
    if (!hit) continue;
    const category = findCategory(categories, rule.category, rule.type);
    if (!category) continue;
    const score = hit.length >= 5 ? 0.86 : 0.74;
    if (!best || score > best.score) best = { category, score };
  }

  if (best) {
    return { category: best.category, confidence: best.score };
  }

  const fallbackType = preferredType ?? (INCOME_HINTS.some((hint) => haystack.includes(hint)) ? "INCOME" : "EXPENSE");
  const fallback = findCategory(categories, fallbackType === "INCOME" ? "Other income" : "Other", fallbackType);
  return fallback ? { category: fallback, confidence: 0.42 } : null;
}

function parseAmount(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  const match = cleaned.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function parseDate(text: string, today = new Date()): string {
  const haystack = normalize(text);
  const base = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

  if (/\byesterday\b/.test(haystack)) {
    base.setUTCDate(base.getUTCDate() - 1);
    return toISODate(base);
  }
  if (/\btoday\b/.test(haystack)) {
    return toISODate(base);
  }

  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const onDay = haystack.match(/\bon\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (onDay) {
    const day = Number(onDay[1]);
    if (day >= 1 && day <= 31) {
      const candidate = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day));
      if (candidate.getUTCDate() === day) {
        return toISODate(candidate);
      }
    }
  }

  return toISODate(base);
}

function extractMerchant(text: string): string | null {
  const onMatch = text.match(/\b(?:on|at|from)\s+([A-Za-z][A-Za-z0-9&.\- ]{1,40})/i);
  if (onMatch) {
    const value = onMatch[1].replace(/\b(yesterday|today|on)\b/gi, "").trim();
    if (value && !/^\d/.test(value)) return value.replace(/\s+/g, " ");
  }

  const tokens = text
    .replace(/₹|rs\.?|inr/gi, " ")
    .replace(/\d+(?:[.,]\d+)?/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !/^(got|paid|for|the|and|spent|on|at)$/i.test(token));
  return tokens[0] ? tokens[0] : null;
}

export function parseQuickAddText(
  text: string,
  categories: FallbackCategory[],
  today = new Date(),
): ParsedQuickAdd | null {
  const amount = parseAmount(text);
  if (!amount) return null;

  const haystack = normalize(text);
  const type: "INCOME" | "EXPENSE" = INCOME_HINTS.some((hint) => haystack.includes(hint))
    ? "INCOME"
    : "EXPENSE";
  const suggestion = suggestCategoryFromText(text, categories, type);
  if (!suggestion) return null;

  const merchant = extractMerchant(text);
  const date = parseDate(text, today);
  const note = merchant ? `${merchant}` : text.trim().slice(0, 200);

  return {
    amount,
    type: suggestion.category.type,
    categoryId: suggestion.category.id,
    categoryName: suggestion.category.name,
    merchant,
    date,
    note,
    confidence: Math.min(0.9, suggestion.confidence),
  };
}

export function buildFallbackBriefing(input: {
  monthLabel: string;
  income: number;
  spent: number;
  savingsRate: number;
  previousSavingsRate: number;
  topCategory?: { name: string; amount: number };
  overBudget?: { name: string; spent: number; budget: number } | null;
}): { insights: string[]; tip: string } {
  const insights = [
    `${input.monthLabel}: income ${formatINR(input.income)}, spending ${formatINR(input.spent)}.`,
    `Savings rate is ${input.savingsRate.toFixed(1)}% versus ${input.previousSavingsRate.toFixed(1)}% last month.`,
  ];

  if (input.topCategory) {
    insights.push(`${input.topCategory.name} is the largest spend at ${formatINR(input.topCategory.amount)}.`);
  } else {
    insights.push("No expense categories have activity yet this month.");
  }

  if (input.overBudget) {
    insights.push(
      `${input.overBudget.name} is over budget: ${formatINR(input.overBudget.spent)} of ${formatINR(input.overBudget.budget)}.`,
    );
  } else {
    insights.push("No category is currently over its monthly budget.");
  }

  const tip = input.overBudget
    ? `Pause discretionary ${input.overBudget.name.toLowerCase()} spend until the category is back under ${formatINR(input.overBudget.budget)}.`
    : input.topCategory
      ? `Set a tighter weekly cap for ${input.topCategory.name} to protect this month's savings rate.`
      : "Add a few transactions so next month's briefing can compare real spending patterns.";

  return { insights: insights.slice(0, 4), tip };
}

export function buildFallbackChatAnswer(input: {
  question: string;
  monthLabel: string;
  spent: number;
  income: number;
  topCategories: { name: string; amount: number }[];
  overBudgets: { name: string; spent: number; budget: number }[];
  groceryNow?: number;
  groceryAverage?: number;
}): string {
  const question = input.question.toLowerCase();
  const lines: string[] = [];

  if (question.includes("overspend") || question.includes("over budget") || question.includes("budget")) {
    if (input.overBudgets.length === 0) {
      lines.push(`No category is over budget in ${input.monthLabel}.`);
    } else {
      lines.push(`These categories are over budget in ${input.monthLabel}:`);
      lines.push("");
      for (const item of input.overBudgets) {
        lines.push(`- **${item.name}**: ${formatINR(item.spent)} spent against ${formatINR(item.budget)}`);
      }
    }
  } else if (question.includes("grocer")) {
    const now = input.groceryNow ?? 0;
    const average = input.groceryAverage ?? 0;
    lines.push(`Groceries this month: **${formatINR(now)}**.`);
    if (average > 0) {
      const delta = ((now - average) / average) * 100;
      lines.push(`That is ${delta >= 0 ? "up" : "down"} ${Math.abs(delta).toFixed(0)}% versus the recent monthly average of ${formatINR(average)}.`);
    }
  } else if (question.includes("save")) {
    const target = 5000;
    lines.push(`To save about ${formatINR(target)} next month, trim the largest flexible categories first.`);
    lines.push("");
    for (const item of input.topCategories.slice(0, 3)) {
      lines.push(`- ${item.name}: ${formatINR(item.amount)} this month`);
    }
    lines.push(`Current spending is ${formatINR(input.spent)} against income of ${formatINR(input.income)}.`);
  } else {
    lines.push(`Here is a snapshot for ${input.monthLabel}:`);
    lines.push(`- Income: ${formatINR(input.income)}`);
    lines.push(`- Spending: ${formatINR(input.spent)}`);
    if (input.topCategories[0]) {
      lines.push(`- Top category: ${input.topCategories[0].name} at ${formatINR(input.topCategories[0].amount)}`);
    }
  }

  lines.push("");
  lines.push("_Offline insights from your own records. Live model answers resume when the gateway is available._");
  return lines.join("\n");
}
