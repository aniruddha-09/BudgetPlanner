"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { MonthSelect } from "@/components/month-select";
import { useCurrency } from "@/components/currency-provider";
import { formatYearMonth, parseYearMonth } from "@/lib/dates";

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE" };
type Budget = {
  id: string;
  categoryId: string;
  amount: number;
  category: { name: string; color: string };
  progress: { spent: number; remaining: number; percent: number; status: "ok" | "warning" | "over" };
};

export function BudgetsClient() {
  const { format } = useCurrency();
  const [month, setMonth] = useState(
    formatYearMonth({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 }),
  );
  const [items, setItems] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const [budgetRes, catRes] = await Promise.all([
        fetch(`/api/budgets?month=${month}`),
        fetch("/api/categories"),
      ]);
      if (!budgetRes.ok || !catRes.ok) throw new Error("Could not load budgets");
      const budgets = await budgetRes.json();
      const cats = await catRes.json();
      setItems(budgets.items);
      const expenseCategories = cats.items.filter((category: Category) => category.type === "EXPENSE");
      setCategories(expenseCategories);
      setCategoryId((current) => current || expenseCategories[0]?.id || "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load budgets");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch(`/api/budgets?month=${month}`), fetch("/api/categories")])
      .then(async ([budgetRes, catRes]) => {
        if (!budgetRes.ok || !catRes.ok) throw new Error("Could not load budgets");
        const budgets = await budgetRes.json();
        const cats = await catRes.json();
        if (!cancelled) {
          setItems(budgets.items);
          const expenseCategories = cats.items.filter((category: Category) => category.type === "EXPENSE");
          setCategories(expenseCategories);
          setCategoryId((current) => current || expenseCategories[0]?.id || "");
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

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const { year, month: monthNumber } = parseYearMonth(month);
    const response = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId,
        year,
        month: monthNumber,
        amount: Number(amount),
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      toast.error(body.error ?? "Could not save the budget");
      return;
    }
    toast.success("Budget saved");
    setAmount("");
    await load();
  }

  async function onDelete(id: string) {
    const response = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not delete the budget");
      return;
    }
    toast.success("Budget deleted");
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Budgets</h1>
          <p className="text-sm text-muted-foreground">Set monthly limits and watch spend against each category.</p>
        </div>
        <MonthSelect
          value={month}
          onChange={(value) => {
            setLoading(true);
            setMonth(value);
          }}
        />
      </div>

      <Card>
        <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="budget-category">Category</Label>
            <Select
              id="budget-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="budget-amount">Monthly amount</Label>
            <Input
              id="budget-amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button type="submit">Save budget</Button>
          </div>
        </form>
      </Card>

      {loading ? <p className="text-sm text-muted-foreground">Loading budgets…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No budgets for this month"
          description="Set a limit for groceries, dining, or any other expense category."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((budget) => (
            <Card key={budget.id}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-center gap-3">
                  <BudgetRing percent={budget.progress.percent} status={budget.progress.status} />
                  <div>
                    <h2 className="font-semibold">{budget.category.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {format(budget.progress.spent)} of {format(budget.amount)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {budget.progress.status !== "ok" ? (
                    <Badge tone={budget.progress.status === "over" ? "danger" : "warning"}>
                      {budget.progress.status === "over" ? "Over budget" : "80% used"}
                    </Badge>
                  ) : null}
                  <Button type="button" size="sm" variant="outline" onClick={() => onDelete(budget.id)}>
                    Delete
                  </Button>
                </div>
              </div>
              <div className="mt-3">
                <Progress value={budget.progress.percent} tone={budget.progress.status} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function BudgetRing({
  percent,
  status,
}: {
  percent: number;
  status: "ok" | "warning" | "over";
}) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const color = status === "over" ? "var(--danger)" : status === "warning" ? "var(--warning)" : "var(--primary)";
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" aria-label={`${Math.round(percent)} percent used`}>
      <circle cx="24" cy="24" r={radius} stroke="var(--muted)" strokeWidth="5" fill="none" />
      <circle
        cx="24"
        cy="24"
        r={radius}
        stroke={color}
        strokeWidth="5"
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={circumference - (clamped / 100) * circumference}
        strokeLinecap="round"
        transform="rotate(-90 24 24)"
      />
    </svg>
  );
}
