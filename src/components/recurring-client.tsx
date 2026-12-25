"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useCurrency } from "@/components/currency-provider";
import { toISODate } from "@/lib/dates";

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE" };
type Recurring = {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  note: string | null;
  frequency: "WEEKLY" | "MONTHLY";
  startDate: string;
  endDate: string | null;
  active: boolean;
  category: { name: string };
};

export function RecurringClient() {
  const { format } = useCurrency();
  const [items, setItems] = useState<Recurring[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [frequency, setFrequency] = useState<"WEEKLY" | "MONTHLY">("MONTHLY");
  const [startDate, setStartDate] = useState(toISODate(new Date()));

  const filteredCategories = useMemo(
    () => categories.filter((category) => category.type === type),
    [categories, type],
  );

  async function load() {
    try {
      const [recRes, catRes] = await Promise.all([fetch("/api/recurring"), fetch("/api/categories")]);
      if (!recRes.ok || !catRes.ok) throw new Error("Could not load recurring transactions");
      const rec = await recRes.json();
      const cats = await catRes.json();
      setItems(rec.items);
      setCategories(cats.items);
      setCategoryId((current) => current || cats.items.find((item: Category) => item.type === "EXPENSE")?.id || "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load recurring transactions");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/recurring"), fetch("/api/categories")])
      .then(async ([recRes, catRes]) => {
        if (!recRes.ok || !catRes.ok) throw new Error("Could not load recurring transactions");
        const rec = await recRes.json();
        const cats = await catRes.json();
        if (!cancelled) {
          setItems(rec.items);
          setCategories(cats.items);
          setCategoryId((current) => current || cats.items.find((item: Category) => item.type === "EXPENSE")?.id || "");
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
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type,
        amount: Number(amount),
        categoryId,
        note,
        frequency,
        startDate,
      }),
    });
    const body = await response.json();
    if (!response.ok) {
      toast.error(body.error ?? "Could not save the recurring transaction");
      return;
    }
    toast.success("Recurring transaction saved");
    setAmount("");
    setNote("");
    await load();
  }

  async function onDelete(id: string) {
    const response = await fetch(`/api/recurring/${id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not delete the recurring transaction");
      return;
    }
    toast.success("Recurring transaction deleted");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Recurring</h1>
        <p className="text-sm text-muted-foreground">
          Weekly and monthly items are added automatically for the current period.
        </p>
      </div>

      <Card>
        <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="rec-type">Type</Label>
            <Select
              id="rec-type"
              value={type}
              onChange={(event) => {
                const next = event.target.value as "INCOME" | "EXPENSE";
                setType(next);
                setCategoryId(categories.find((category) => category.type === next)?.id ?? "");
              }}
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="rec-amount">Amount</Label>
            <Input
              id="rec-amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="rec-category">Category</Label>
            <Select
              id="rec-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              {filteredCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="rec-frequency">Frequency</Label>
            <Select
              id="rec-frequency"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value as "WEEKLY" | "MONTHLY")}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="WEEKLY">Weekly</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="rec-start">Start date</Label>
            <Input
              id="rec-start"
              type="date"
              required
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="rec-note">Note</Label>
            <Input id="rec-note" value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
          <div className="md:col-span-2 xl:col-span-3">
            <Button type="submit">Add recurring transaction</Button>
          </div>
        </form>
      </Card>

      {loading ? <p className="text-sm text-muted-foreground">Loading recurring items…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No recurring transactions"
          description="Add rent, salary, or a weekly grocery run so they appear automatically."
        />
      ) : (
        <div className="grid gap-3">
          {items.map((item) => (
            <Card key={item.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">
                  {item.category.name} · {format(item.amount)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {item.frequency.toLowerCase()} from {item.startDate}
                  {item.note ? ` · ${item.note}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge>{item.type}</Badge>
                <Button type="button" size="sm" variant="outline" onClick={() => onDelete(item.id)}>
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
