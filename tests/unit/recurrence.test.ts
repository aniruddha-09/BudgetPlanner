import { describe, expect, it } from "vitest";
import {
  dueOccurrences,
  nextOccurrence,
  occurrencesBetween,
} from "@/lib/recurrence";
import { parseISODate, toISODate } from "@/lib/dates";

describe("weekly recurrence", () => {
  const rule = {
    frequency: "WEEKLY" as const,
    startDate: "2026-10-05",
  };

  it("lists weekly dates through the end of the range", () => {
    const dates = occurrencesBetween(rule, "2026-10-01", "2026-10-26").map(toISODate);
    expect(dates).toEqual(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"]);
  });

  it("returns the next weekly date after a given day", () => {
    const next = nextOccurrence(rule, parseISODate("2026-10-12"));
    expect(next && toISODate(next)).toBe("2026-10-19");
  });
});

describe("monthly recurrence", () => {
  it("clamps the day to the last day of shorter months", () => {
    const dates = occurrencesBetween(
      { frequency: "MONTHLY", startDate: "2026-01-31" },
      "2026-01-01",
      "2026-04-30",
    ).map(toISODate);
    expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  it("stops at the end date", () => {
    const dates = dueOccurrences(
      {
        frequency: "MONTHLY",
        startDate: "2026-10-01",
        endDate: "2026-11-01",
      },
      parseISODate("2026-12-25"),
    );
    expect(dates).toEqual(["2026-10-01", "2026-11-01"]);
  });
});
