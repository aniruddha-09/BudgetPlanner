"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MonthSelect } from "@/components/month-select";
import { AnimatedNumber } from "@/components/animated-number";
import { ChartTooltip } from "@/components/chart-tooltip";
import { CategoryIcon } from "@/components/category-icon";
import { formatINR } from "@/lib/money";
import { formatYearMonth } from "@/lib/dates";
import { cn } from "@/lib/utils";

type DashboardData = {
  month: string;
  totals: { income: number; spent: number; remaining: number; savingsRate: number };
  deltas: { income: number; spent: number; remaining: number; savingsRate: number };
  sparklines: { income: number[]; spent: number[]; remaining: number[]; savingsRate: number[] };
  spendByCategory: { id: string; name: string; color: string; amount: number }[];
  topCategories: { id: string; name: string; color: string; amount: number }[];
  budgetAlerts: {
    id: string;
    categoryName: string;
    status: "warning" | "over";
    percent: number;
    spent: number;
    budget: number;
  }[];
  budgets: {
    id: string;
    categoryName: string;
    color: string;
    spent: number;
    budget: number;
    percent: number;
    status: "ok" | "warning" | "over";
  }[];
  trend: { month: string; income: number; expense: number; net: number }[];
  dailySpend: { day: number; date: string; amount: number }[];
  burnDown: { day: number; actual: number | null; budgetPace: number; projected: number | null }[];
  topMerchants: { name: string; amount: number; category: string; color: string }[];
  recentTransactions: {
    id: string;
    type: "INCOME" | "EXPENSE";
    amount: number;
    date: string;
    note: string | null;
    category: { name: string; color: string; icon: string };
  }[];
  insights: { id: string; title: string; detail: string; tone: string }[];
  budgetHealth: number;
};

export function DashboardClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [month, setMonth] = useState(
    searchParams.get("month") ||
      formatYearMonth({
        year: new Date().getFullYear(),
        month: new Date().getMonth() + 1,
      }),
  );
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSlice, setActiveSlice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/dashboard?month=${month}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the dashboard");
        return response.json();
      })
      .then((payload) => {
        if (!cancelled) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const maxDaily = useMemo(
    () => Math.max(1, ...(data?.dailySpend.map((item) => item.amount) ?? [1])),
    [data],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Cash flow, budgets, and spending signals for the month.</p>
        </div>
        <MonthSelect
          value={month}
          onChange={(value) => {
            setLoading(true);
            setMonth(value);
            router.replace(`/dashboard?month=${value}`);
          }}
        />
      </div>

      {loading ? <DashboardSkeleton /> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {data && !loading ? (
        <>
          {data.budgetAlerts.length > 0 ? (
            <div className="space-y-2" data-testid="budget-alerts">
              {data.budgetAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col gap-1 rounded-2xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm">
                    <span className="font-medium">{alert.categoryName}</span> is at {alert.percent}% of its budget (
                    {formatINR(alert.spent)} of {formatINR(alert.budget)}).
                  </p>
                  <Badge tone={alert.status === "over" ? "danger" : "warning"}>
                    {alert.status === "over" ? "Over budget" : "Approaching limit"}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Net balance"
              value={data.totals.remaining}
              format={formatINR}
              delta={data.deltas.remaining}
              spark={data.sparklines.remaining}
              testId="total-remaining"
            />
            <KpiCard
              label="Income"
              value={data.totals.income}
              format={formatINR}
              delta={data.deltas.income}
              spark={data.sparklines.income}
              testId="total-income"
            />
            <KpiCard
              label="Spent"
              value={data.totals.spent}
              format={formatINR}
              delta={data.deltas.spent}
              spark={data.sparklines.spent}
              invert
              testId="total-spent"
            />
            <KpiCard
              label="Savings rate"
              value={data.totals.savingsRate}
              format={(value) => `${value.toFixed(1)}%`}
              delta={data.deltas.savingsRate}
              spark={data.sparklines.savingsRate}
              testId="savings-rate"
              deltaSuffix=" pts"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold">Cash flow</h2>
                <p className="text-xs text-muted-foreground">Income, expense, and net over 12 months</p>
              </div>
              <div className="h-80" role="img" aria-label="Cash flow area chart for the last 12 months">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.trend}>
                    <defs>
                      <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#be123c" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#be123c" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(value) => formatINR(value, true)} width={78} tick={{ fontSize: 11 }} />
                    <Tooltip content={<ChartTooltip />} />
                    <Area type="monotone" dataKey="income" name="Income" stroke="#0f766e" fill="url(#incomeFill)" />
                    <Area type="monotone" dataKey="expense" name="Expense" stroke="#be123c" fill="url(#expenseFill)" />
                    <Line type="monotone" dataKey="net" name="Net" stroke="#4338ca" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Budget health</h2>
                <span className="tabular text-2xl font-semibold" data-testid="budget-health">
                  {data.budgetHealth}
                </span>
              </div>
              <HealthRing score={data.budgetHealth} />
              <div className="mt-4 space-y-2" data-testid="insights-panel">
                {data.insights.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No unusual signals this month.</p>
                ) : (
                  data.insights.map((insight) => (
                    <div key={insight.id} className="rounded-xl bg-muted/70 px-3 py-2">
                      <p className="text-sm font-medium">{insight.title}</p>
                      <p className="text-xs text-muted-foreground">{insight.detail}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-base font-semibold">Spending by category</h2>
              {data.spendByCategory.length === 0 ? (
                <EmptyState title="No expenses this month" description="Add an expense to see the category breakdown." />
              ) : (
                <div className="grid gap-4 md:grid-cols-[220px_1fr]">
                  <div className="relative h-56" role="img" aria-label="Spending by category donut chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.spendByCategory}
                          dataKey="amount"
                          nameKey="name"
                          innerRadius={62}
                          outerRadius={88}
                          paddingAngle={2}
                          onMouseEnter={(_, index) => setActiveSlice(data.spendByCategory[index]?.id ?? null)}
                          onMouseLeave={() => setActiveSlice(null)}
                        >
                          {data.spendByCategory.map((entry) => (
                            <Cell
                              key={entry.id}
                              fill={entry.color}
                              opacity={!activeSlice || activeSlice === entry.id ? 1 : 0.35}
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <p className="text-xs text-muted-foreground">Spent</p>
                      <p className="tabular text-sm font-semibold">{formatINR(data.totals.spent)}</p>
                    </div>
                  </div>
                  <ul className="space-y-2">
                    {data.spendByCategory.map((category) => (
                      <li
                        key={category.id}
                        className="flex items-center justify-between text-sm"
                        onMouseEnter={() => setActiveSlice(category.id)}
                        onMouseLeave={() => setActiveSlice(null)}
                      >
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: category.color }} />
                          {category.name}
                        </span>
                        <span className="tabular font-medium">{formatINR(category.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="mb-4 text-base font-semibold">Budget vs actual</h2>
              {data.budgets.length === 0 ? (
                <EmptyState title="No budgets this month" description="Set category limits to compare planned and actual spend." />
              ) : (
                <div className="h-72" role="img" aria-label="Budget versus actual spending by category">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.budgets} layout="vertical" margin={{ left: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis type="number" tickFormatter={(value) => formatINR(value, true)} />
                      <YAxis type="category" dataKey="categoryName" width={90} tick={{ fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar dataKey="budget" name="Budget" fill="#94a3b8" radius={[0, 8, 8, 0]} />
                      <Bar dataKey="spent" name="Spent" radius={[0, 8, 8, 0]}>
                        {data.budgets.map((entry) => (
                          <Cell
                            key={entry.id}
                            fill={entry.status === "over" ? "#be123c" : entry.status === "warning" ? "#b45309" : "#0f766e"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-base font-semibold">Daily spending</h2>
              <div className="grid grid-cols-7 gap-2" role="img" aria-label="Daily spending heatmap for the selected month">
                {data.dailySpend.map((item) => (
                  <div
                    key={item.date}
                    title={`${item.date}: ${formatINR(item.amount)}`}
                    className="flex aspect-square items-center justify-center rounded-lg text-[11px] tabular"
                    style={{
                      background: `rgba(15, 118, 110, ${0.12 + (item.amount / maxDaily) * 0.78})`,
                      color: item.amount / maxDaily > 0.55 ? "white" : "inherit",
                    }}
                  >
                    {item.day}
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="mb-4 text-base font-semibold">Budget burn-down</h2>
              <div className="h-64" role="img" aria-label="Cumulative spend versus budget pace">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.burnDown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="day" />
                    <YAxis tickFormatter={(value) => formatINR(value, true)} width={78} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="budgetPace" name="Budget pace" stroke="#94a3b8" dot={false} />
                    <Line type="monotone" dataKey="actual" name="Actual" stroke="#0f766e" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="projected" name="Projected" stroke="#b45309" strokeDasharray="4 4" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-base font-semibold">Top merchants</h2>
              <ul className="space-y-3">
                {data.topMerchants.map((merchant) => {
                  const max = data.topMerchants[0]?.amount || 1;
                  return (
                    <li key={merchant.name}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span>{merchant.name}</span>
                        <span className="tabular font-medium">{formatINR(merchant.amount)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${(merchant.amount / max) * 100}%`, background: merchant.color }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card>
              <h2 className="mb-4 text-base font-semibold">Recent transactions</h2>
              <ul className="space-y-3" data-testid="recent-transactions">
                {data.recentTransactions.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                        style={{ background: item.category.color }}
                      >
                        <CategoryIcon name={item.category.icon} className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-medium">{item.note || item.category.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.date} · {item.category.name}
                        </p>
                      </div>
                    </div>
                    <span className={cn("tabular text-sm font-semibold", item.type === "INCOME" ? "text-success" : "text-foreground")}>
                      {item.type === "INCOME" ? "+" : "-"}
                      {formatINR(item.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function KpiCard({
  label,
  value,
  format,
  delta,
  spark,
  testId,
  invert = false,
  deltaSuffix = "%",
}: {
  label: string;
  value: number;
  format: (value: number) => string;
  delta: number;
  spark: number[];
  testId: string;
  invert?: boolean;
  deltaSuffix?: string;
}) {
  const positive = invert ? delta <= 0 : delta >= 0;
  const max = Math.max(...spark, 1);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }}>
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">
              <AnimatedNumber value={value} format={format} testId={testId} />
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-medium",
              positive ? "bg-success/15 text-success" : "bg-danger/15 text-danger",
            )}
          >
            {delta > 0 ? "+" : ""}
            {delta.toFixed(1)}
            {deltaSuffix}
          </span>
        </div>
        <div className="mt-4 flex h-10 items-end gap-1" aria-hidden="true">
          {spark.map((point, index) => (
            <span
              key={index}
              className="flex-1 rounded-sm bg-primary/70"
              style={{ height: `${Math.max(12, (Math.abs(point) / max) * 100)}%` }}
            />
          ))}
        </div>
      </Card>
    </motion.div>
  );
}

function HealthRing({ score }: { score: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="flex justify-center">
      <svg width="120" height="120" viewBox="0 0 120 120" aria-label={`Budget health score ${score}`}>
        <circle cx="60" cy="60" r={radius} stroke="var(--muted)" strokeWidth="10" fill="none" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          stroke="var(--primary)"
          strokeWidth="10"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 60 60)"
        />
        <text x="60" y="65" textAnchor="middle" className="fill-foreground text-lg font-semibold">
          {score}
        </text>
      </svg>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-36" />
      ))}
    </div>
  );
}
