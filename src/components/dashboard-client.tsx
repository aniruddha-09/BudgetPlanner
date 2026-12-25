"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Cell,
  Legend,
  Line,
  LineChart,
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
import { MonthSelect } from "@/components/month-select";
import { formatINR } from "@/lib/money";
import { formatYearMonth } from "@/lib/dates";

type DashboardData = {
  month: string;
  totals: { income: number; spent: number; remaining: number; savingsRate: number };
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
  trend: { month: string; income: number; expense: number }[];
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Monthly totals, trends, and budget alerts.</p>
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

      {loading ? <p className="text-sm text-muted-foreground">Loading dashboard…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {data ? (
        <>
          {data.budgetAlerts.length > 0 ? (
            <div className="space-y-2" data-testid="budget-alerts">
              {data.budgetAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm">
                    <span className="font-medium">{alert.categoryName}</span> is at{" "}
                    {alert.percent}% of its budget ({formatINR(alert.spent)} of {formatINR(alert.budget)}).
                  </p>
                  <Badge tone={alert.status === "over" ? "danger" : "warning"}>
                    {alert.status === "over" ? "Over budget" : "Approaching limit"}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Income" value={formatINR(data.totals.income)} testId="total-income" />
            <StatCard label="Spent" value={formatINR(data.totals.spent)} testId="total-spent" />
            <StatCard label="Remaining" value={formatINR(data.totals.remaining)} testId="total-remaining" />
            <StatCard
              label="Savings rate"
              value={`${data.totals.savingsRate.toFixed(1)}%`}
              testId="savings-rate"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-base font-semibold">Spending by category</h2>
              {data.spendByCategory.length === 0 ? (
                <EmptyState
                  title="No expenses this month"
                  description="Add an expense to see the category breakdown."
                />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.spendByCategory}
                        dataKey="amount"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={90}
                        isAnimationActive={false}
                      >
                        {data.spendByCategory.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatINR(Number(value))} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <h2 className="mb-4 text-base font-semibold">Income vs expenses</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.trend}>
                    <XAxis dataKey="month" />
                    <YAxis tickFormatter={(value) => formatINR(value, true)} width={80} />
                    <Tooltip formatter={(value) => formatINR(Number(value))} />
                    <Legend />
                    <Line type="monotone" dataKey="income" stroke="#0f766e" strokeWidth={2} isAnimationActive={false} />
                    <Line type="monotone" dataKey="expense" stroke="#be123c" strokeWidth={2} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 text-base font-semibold">Top categories</h2>
            {data.topCategories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No spending recorded for this month.</p>
            ) : (
              <ul className="space-y-3">
                {data.topCategories.map((category) => (
                  <li key={category.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: category.color }}
                      />
                      {category.name}
                    </span>
                    <span className="font-medium">{formatINR(category.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId: string;
}) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight" data-testid={testId}>
        {value}
      </p>
    </Card>
  );
}
