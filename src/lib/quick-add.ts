import { toISODate } from "@/lib/dates";

export type LedgerCategory = {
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

const INCOME_HINTS = ["salary", "got", "received", "credited", "income", "freelance", "refund", "allowance"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function findCategory(categories: LedgerCategory[], name: string, type: "INCOME" | "EXPENSE") {
  const exact = categories.find(
    (category) => category.type === type && category.name.toLowerCase() === name.toLowerCase(),
  );
  if (exact) return exact;
  return categories.find((category) => category.type === type) ?? categories[0] ?? null;
}

export function suggestCategoryFromText(
  text: string,
  categories: LedgerCategory[],
  preferredType?: "INCOME" | "EXPENSE",
): { category: LedgerCategory; confidence: number } | null {
  if (categories.length === 0) return null;
  const haystack = normalize(text);
  if (!haystack) return null;

  let best: { category: LedgerCategory; score: number } | null = null;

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
    const named = categories.find(
      (category) => category.type === rule.type && category.name.toLowerCase() === rule.category.toLowerCase(),
    );
    const category = named ?? findCategory(categories, rule.category, rule.type);
    if (!category) continue;
    const score = named ? (hit.length >= 5 ? 0.86 : 0.74) : 0.55;
    if (!best || score > best.score) best = { category, score };
  }

  if (best) {
    return { category: best.category, confidence: best.score };
  }

  const fallbackType = preferredType ?? (INCOME_HINTS.some((hint) => haystack.includes(hint)) ? "INCOME" : "EXPENSE");
  const fallback = findCategory(categories, fallbackType === "INCOME" ? "Other income" : "Other", fallbackType);
  return fallback ? { category: fallback, confidence: 0.42 } : null;
}

export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  const kilo = cleaned.match(/(?:₹|\$|€|£|rs\.?|inr|usd|eur|gbp)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
  if (kilo) {
    const amount = Number(kilo[1]) * 1000;
    return Number.isFinite(amount) && amount > 0 ? amount : null;
  }
  const match = cleaned.match(/(?:₹|\$|€|£|rs\.?|inr|usd|eur|gbp)?\s*(\d+(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const amount = Number(match[1]);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function utcDate(today: Date) {
  return new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
}

export function parseDate(text: string, today = new Date()): string {
  const haystack = normalize(text);
  const base = utcDate(today);

  if (/\byesterday\b/.test(haystack)) {
    base.setUTCDate(base.getUTCDate() - 1);
    return toISODate(base);
  }
  if (/\btoday\b/.test(haystack)) {
    return toISODate(base);
  }

  const lastWeekday = haystack.match(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (lastWeekday) {
    const target = WEEKDAYS.indexOf(lastWeekday[1]);
    const current = base.getUTCDay();
    const delta = (current - target + 7) % 7 || 7;
    base.setUTCDate(base.getUTCDate() - delta);
    return toISODate(base);
  }

  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const named = haystack.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/,
  );
  if (named) {
    const monthIndex = MONTHS.findIndex((month) => month.startsWith(named[1].slice(0, 3)));
    const day = Number(named[2]);
    if (monthIndex >= 0 && day >= 1 && day <= 31) {
      const candidate = new Date(Date.UTC(base.getUTCFullYear(), monthIndex, day));
      if (candidate.getUTCDate() === day) return toISODate(candidate);
    }
  }

  const onDay = haystack.match(/\bon\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (onDay) {
    const day = Number(onDay[1]);
    if (day >= 1 && day <= 31) {
      const candidate = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), day));
      if (candidate.getUTCDate() === day) return toISODate(candidate);
    }
  }

  return toISODate(utcDate(today));
}

export function extractMerchant(text: string): string | null {
  const onMatch = text.match(/\b(?:on|at|from)\s+([A-Za-z][A-Za-z0-9&.\- ]{1,40})/i);
  if (onMatch) {
    const value = onMatch[1]
      .replace(/\b(yesterday|today|on|last|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, "")
      .trim();
    if (value && !/^\d/.test(value)) return value.replace(/\s+/g, " ");
  }

  const tokens = text
    .replace(/₹|\$|€|£|rs\.?|inr|usd|eur|gbp/gi, " ")
    .replace(/\d+(?:[.,]\d+)?\s*k?/gi, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !/^(got|paid|for|the|and|spent|on|at|from)$/i.test(token));
  return tokens[0] ? tokens[0] : null;
}

export function parseQuickAddText(
  text: string,
  categories: LedgerCategory[],
  today = new Date(),
  historyCategory?: LedgerCategory | null,
): ParsedQuickAdd | null {
  const amount = parseAmount(text);
  if (!amount) return null;

  const haystack = normalize(text);
  const type: "INCOME" | "EXPENSE" = INCOME_HINTS.some((hint) => haystack.includes(hint))
    ? "INCOME"
    : "EXPENSE";
  const suggestion = historyCategory
    ? { category: historyCategory, confidence: 0.94 }
    : suggestCategoryFromText(text, categories, type);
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
    confidence: Math.min(0.96, suggestion.confidence),
  };
}
