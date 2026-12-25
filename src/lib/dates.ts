export type YearMonth = {
  year: number;
  month: number;
};

export function parseYearMonth(value: string | null | undefined, fallback = new Date()): YearMonth {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    const [year, month] = value.split("-").map(Number);
    if (month >= 1 && month <= 12) {
      return { year, month };
    }
  }
  return { year: fallback.getFullYear(), month: fallback.getMonth() + 1 };
}

export function formatYearMonth({ year, month }: YearMonth): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function monthLabel({ year, month }: YearMonth): string {
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function startOfMonth({ year, month }: YearMonth): Date {
  return new Date(Date.UTC(year, month - 1, 1));
}

export function endOfMonth({ year, month }: YearMonth): Date {
  return new Date(Date.UTC(year, month, 0));
}

export function addMonths({ year, month }: YearMonth, delta: number): YearMonth {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function todayUTC(now = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDay(year: number, month: number, day: number): number {
  return Math.min(day, daysInMonth(year, month));
}

export function lastNMonths(count: number, from = new Date()): YearMonth[] {
  const current = { year: from.getFullYear(), month: from.getMonth() + 1 };
  return Array.from({ length: count }, (_, index) => addMonths(current, index - (count - 1)));
}
