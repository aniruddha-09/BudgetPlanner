import { prisma } from "@/lib/prisma";
import { daysInMonth, formatYearMonth, monthLabel, parseYearMonth, toISODate } from "@/lib/dates";
import { formatMoney, toAmount } from "@/lib/money";
import { projectedMonthEndSpend } from "@/lib/insights";
import { getMonthSnapshot, getMonthlyTrend, getSpendingByCategory } from "@/server/ledger-queries";
import { getUserPreferences } from "@/server/preferences";
import { addMonths } from "@/lib/dates";

function money(value: number, currency: string) {
  return formatMoney(value, currency);
}

function extractAmount(question: string) {
  const match = question.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*k\b|(\d+(?:\.\d+)?)/i);
  if (!match) return null;
  if (match[1]) return Number(match[1]) * 1000;
  return Number(match[2]);
}

function findMentionedCategory(question: string, names: string[]) {
  const haystack = question.toLowerCase();
  return names.find((name) => haystack.includes(name.toLowerCase())) ?? null;
}

export async function answerFromLedger(userId: string, question: string) {
  const prefs = await getUserPreferences(userId);
  const currency = prefs?.currency ?? "INR";
  const month = parseYearMonth(undefined);
  const snapshot = await getMonthSnapshot(userId, formatYearMonth(month));
  const categories = await prisma.category.findMany({
    where: { userId },
    select: { name: true },
  });
  const categoryNames = categories.map((category) => category.name);
  const q = question.toLowerCase();
  const lines: string[] = [];
  const cards: Array<{ title: string; rows: Array<{ label: string; value: number }> }> = [];

  if (snapshot.transactions.length === 0) {
    return {
      text: "There are no transactions yet. Add your first income or expense, then ask about spending, budgets, or savings.",
      cards,
    };
  }

  const mentioned = findMentionedCategory(question, categoryNames);

  if (q.includes("overspend") || q.includes("over budget") || (q.includes("budget") && !mentioned)) {
    const over = snapshot.budgets.items.filter((item) => item.status === "over");
    if (over.length === 0) {
      lines.push(`No category is over budget in ${monthLabel(month)}.`);
    } else {
      lines.push(`These categories are over budget in ${monthLabel(month)}:`);
      lines.push("");
      for (const item of over) {
        lines.push(`- **${item.category}**: ${money(item.spent, currency)} spent against ${money(item.budget, currency)}`);
      }
    }
    cards.push({
      title: "Budget pressure",
      rows: snapshot.budgets.items.slice(0, 5).map((item) => ({ label: item.category, value: item.spent })),
    });
  } else if (mentioned && (q.includes("compar") || q.includes("last 3") || q.includes("average") || q.includes("vs"))) {
    const history = await Promise.all(
      [1, 2, 3].map((delta) => getSpendingByCategory(userId, formatYearMonth(addMonths(month, -delta)))),
    );
    const now = snapshot.spending.items.find((item) => item.name === mentioned)?.amount ?? 0;
    const average =
      history.reduce((sum, item) => sum + (item.items.find((row) => row.name === mentioned)?.amount ?? 0), 0) /
      history.length;
    lines.push(`${mentioned} this month: **${money(now, currency)}**.`);
    if (average > 0) {
      const delta = ((now - average) / average) * 100;
      lines.push(
        `That is ${delta >= 0 ? "up" : "down"} ${Math.abs(delta).toFixed(0)}% versus the last 3-month average of ${money(average, currency)}.`,
      );
    } else {
      lines.push("There is not enough history yet to compare the last 3 months.");
    }
  } else if (q.includes("save")) {
    const target = extractAmount(question) ?? 5000;
    const cuts = snapshot.spending.items.slice(0, 3);
    lines.push(`To save about ${money(target, currency)} next month, trim the largest flexible categories first.`);
    lines.push("");
    let remaining = target;
    for (const item of cuts) {
      const cut = Math.min(remaining, Math.max(item.amount * 0.2, Math.min(item.amount, remaining)));
      remaining = Math.max(0, remaining - cut);
      lines.push(`- ${item.name}: ${money(item.amount, currency)} this month. A ${money(cut, currency)} cut is realistic.`);
    }
    lines.push(`Current spending is ${money(snapshot.spent, currency)} against income of ${money(snapshot.income, currency)}.`);
    cards.push({
      title: "Top spending",
      rows: cuts.map((item) => ({ label: item.name, value: item.amount })),
    });
  } else if (q.includes("merchant") || q.includes("where did i spend")) {
    const merchants = new Map<string, number>();
    for (const row of snapshot.transactions.filter((item) => item.type === "EXPENSE")) {
      const key = row.note?.split("·")[0]?.trim() || row.category.name;
      merchants.set(key, (merchants.get(key) ?? 0) + toAmount(row.amount));
    }
    const top = [...merchants.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    lines.push(`Top merchants in ${monthLabel(month)}:`);
    lines.push("");
    for (const [name, amount] of top) {
      lines.push(`- ${name}: ${money(amount, currency)}`);
    }
    cards.push({ title: "Merchants", rows: top.map(([label, value]) => ({ label, value })) });
  } else if (q.includes("recurring") || q.includes("bill")) {
    const recurring = await prisma.recurringTransaction.findMany({
      where: { userId, active: true },
      include: { category: true },
      orderBy: { amount: "desc" },
    });
    if (recurring.length === 0) {
      lines.push("No active recurring bills are set up yet.");
    } else {
      lines.push("Active recurring items:");
      lines.push("");
      for (const item of recurring) {
        lines.push(`- ${item.note || item.category.name}: ${money(toAmount(item.amount), currency)} ${item.frequency.toLowerCase()}`);
      }
    }
  } else if (q.includes("burn") || q.includes("month-end") || q.includes("month end") || q.includes("project")) {
    const today = new Date();
    const projected = projectedMonthEndSpend(snapshot.spent, today.getDate(), daysInMonth(month.year, month.month));
    lines.push(`Spent so far this month: ${money(snapshot.spent, currency)}.`);
    lines.push(`At the current burn rate, month-end spending may reach ${money(projected, currency)}.`);
  } else if (q.includes("saving")) {
    const goal = prefs?.savingsGoalPercent ?? 20;
    lines.push(`Savings rate this month is ${snapshot.savingsRate.toFixed(1)}%.`);
    lines.push(`Your personal goal is ${goal.toFixed(0)}%.`);
    lines.push(
      snapshot.savingsRate >= goal
        ? "You are at or above the savings goal."
        : `You are ${(goal - snapshot.savingsRate).toFixed(1)} points below the goal.`,
    );
  } else if (q.includes("trend") || q.includes("income vs") || q.includes("cash flow")) {
    const trend = await getMonthlyTrend(userId, 6);
    lines.push("Income and spending over the last 6 months:");
    lines.push("");
    for (const item of trend) {
      lines.push(`- ${item.month}: income ${money(item.income, currency)}, spending ${money(item.spent, currency)}`);
    }
    cards.push({ title: "Monthly spending", rows: trend.map((item) => ({ label: item.month, value: item.spent })) });
  } else if (q.includes("largest") || q.includes("biggest")) {
    const largest = [...snapshot.transactions]
      .filter((row) => row.type === "EXPENSE")
      .sort((a, b) => toAmount(b.amount) - toAmount(a.amount))
      .slice(0, 5);
    lines.push("Largest expenses this month:");
    lines.push("");
    for (const row of largest) {
      lines.push(`- ${toISODate(row.date)} · ${row.category.name} · ${row.note ?? "No note"} · ${money(toAmount(row.amount), currency)}`);
    }
  } else if (mentioned || q.includes("search") || q.includes("find")) {
    const needle = mentioned ?? question.replace(/search|find|for/gi, "").trim();
    const matches = snapshot.transactions.filter((row) => {
      const haystack = `${row.note ?? ""} ${row.category.name}`.toLowerCase();
      return haystack.includes(needle.toLowerCase());
    });
    if (matches.length === 0) {
      lines.push(`No transactions matched “${needle}” this month.`);
    } else {
      lines.push(`Matches for “${needle}”:`);
      lines.push("");
      for (const row of matches.slice(0, 8)) {
        lines.push(`- ${toISODate(row.date)} · ${row.category.name} · ${money(toAmount(row.amount), currency)}`);
      }
    }
  } else if (q.includes("categor") || q.includes("breakdown")) {
    lines.push(`Spending by category in ${monthLabel(month)}:`);
    lines.push("");
    for (const item of snapshot.spending.items) {
      lines.push(`- ${item.name}: ${money(item.amount, currency)}`);
    }
    cards.push({
      title: "Categories",
      rows: snapshot.spending.items.slice(0, 6).map((item) => ({ label: item.name, value: item.amount })),
    });
  } else {
    lines.push(`Here is a snapshot for ${monthLabel(month)}:`);
    lines.push(`- Income: ${money(snapshot.income, currency)}`);
    lines.push(`- Spending: ${money(snapshot.spent, currency)}`);
    lines.push(`- Savings rate: ${snapshot.savingsRate.toFixed(1)}%`);
    if (snapshot.spending.items[0]) {
      lines.push(`- Top category: ${snapshot.spending.items[0].name} at ${money(snapshot.spending.items[0].amount, currency)}`);
    }
    cards.push({
      title: "Spending by category",
      rows: snapshot.spending.items.slice(0, 4).map((item) => ({ label: item.name, value: item.amount })),
    });
  }

  return { text: lines.join("\n"), cards };
}
