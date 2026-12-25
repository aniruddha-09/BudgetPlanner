import {
  clampDay,
  parseISODate,
  toISODate,
  todayUTC,
} from "@/lib/dates";

export type RecurrenceFrequency = "WEEKLY" | "MONTHLY";

export type RecurrenceRule = {
  frequency: RecurrenceFrequency;
  startDate: Date | string;
  endDate?: Date | string | null;
};

function asUTCDate(value: Date | string): Date {
  if (typeof value === "string") {
    return parseISODate(value.slice(0, 10));
  }
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function nextOccurrence(rule: RecurrenceRule, after: Date): Date | null {
  const start = asUTCDate(rule.startDate);
  const end = rule.endDate ? asUTCDate(rule.endDate) : null;
  const cursorAfter = asUTCDate(after);

  if (rule.frequency === "WEEKLY") {
    let current = start;
    while (current <= cursorAfter) {
      current = addDays(current, 7);
    }
    if (end && current > end) {
      return null;
    }
    return current;
  }

  const day = start.getUTCDate();
  let year = cursorAfter.getUTCFullYear();
  let month = cursorAfter.getUTCMonth() + 1;
  let candidate = new Date(Date.UTC(year, month - 1, clampDay(year, month, day)));

  if (candidate <= cursorAfter || candidate < start) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    candidate = new Date(Date.UTC(year, month - 1, clampDay(year, month, day)));
  }

  if (candidate < start) {
    return null;
  }
  if (end && candidate > end) {
    return null;
  }
  return candidate;
}

export function occurrencesBetween(
  rule: RecurrenceRule,
  from: Date | string,
  to: Date | string,
): Date[] {
  const start = asUTCDate(rule.startDate);
  const rangeStart = asUTCDate(from);
  const rangeEnd = asUTCDate(to);
  const end = rule.endDate ? asUTCDate(rule.endDate) : null;
  const last = end && end < rangeEnd ? end : rangeEnd;
  const dates: Date[] = [];

  if (rule.frequency === "WEEKLY") {
    let current = start;
    while (current < rangeStart) {
      current = addDays(current, 7);
    }
    while (current <= last) {
      dates.push(current);
      current = addDays(current, 7);
    }
    return dates;
  }

  const day = start.getUTCDate();
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth() + 1;
  let current = start;

  while (current <= last) {
    if (current >= rangeStart) {
      dates.push(current);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    current = new Date(Date.UTC(year, month - 1, clampDay(year, month, day)));
  }

  return dates;
}

export function dueOccurrences(
  rule: RecurrenceRule,
  asOf: Date = todayUTC(),
): string[] {
  return occurrencesBetween(rule, rule.startDate, asOf).map(toISODate);
}
