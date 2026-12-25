"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/modal";
import { MonthSelect } from "@/components/month-select";
import { formatINR } from "@/lib/money";
import { formatYearMonth, toISODate } from "@/lib/dates";
import { SourceBadge } from "@/components/source-badge";

type Category = { id: string; name: string; type: "INCOME" | "EXPENSE"; color: string };
type Transaction = {
  id: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  date: string;
  note: string | null;
  category: Category;
};

const emptyForm = {
  type: "EXPENSE" as "INCOME" | "EXPENSE",
  amount: "",
  date: toISODate(new Date()),
  categoryId: "",
  note: "",
};

export function TransactionsClient() {
  const searchParams = useSearchParams();
  const [month, setMonth] = useState(
    formatYearMonth({ year: new Date().getFullYear(), month: new Date().getMonth() + 1 }),
  );
  const [categoryId, setCategoryId] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<{
    categoryId: string;
    categoryName: string;
    confidence: number;
    source: "model" | "fallback";
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState(emptyForm);
  const pageSize = 10;

  const filteredCategories = useMemo(
    () => categories.filter((category) => category.type === (open ? form.type : "EXPENSE")),
    [categories, form.type, open],
  );

  async function load() {
    const params = new URLSearchParams({
      month,
      page: String(page),
      pageSize: String(pageSize),
    });
    if (categoryId) params.set("categoryId", categoryId);
    if (type) params.set("type", type);
    if (search) params.set("search", search);

    try {
      const [txRes, catRes] = await Promise.all([
        fetch(`/api/transactions?${params}`),
        fetch("/api/categories"),
      ]);
      if (!txRes.ok || !catRes.ok) throw new Error("Could not load transactions");
      const tx = await txRes.json();
      const cats = await catRes.json();
      setItems(tx.items);
      setTotal(tx.total);
      setCategories(cats.items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load transactions");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      month,
      page: String(page),
      pageSize: String(pageSize),
    });
    if (categoryId) params.set("categoryId", categoryId);
    if (type) params.set("type", type);
    if (search) params.set("search", search);

    Promise.all([fetch(`/api/transactions?${params}`), fetch("/api/categories")])
      .then(async ([txRes, catRes]) => {
        if (!txRes.ok || !catRes.ok) throw new Error("Could not load transactions");
        const tx = await txRes.json();
        const cats = await catRes.json();
        if (!cancelled) {
          setItems(tx.items);
          setTotal(tx.total);
          setCategories(cats.items);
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
  }, [month, categoryId, type, search, page]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      categoryId: categories.find((category) => category.type === "EXPENSE")?.id ?? "",
    });
    setOpen(true);
  }

  const createRequested = searchParams.get("new") === "1" && categories.length > 0 && !editing;
  const modalOpen = open || createRequested;
  const activeForm =
    createRequested && !open
      ? {
          ...emptyForm,
          categoryId: categories.find((category) => category.type === "EXPENSE")?.id ?? "",
        }
      : form;

  useEffect(() => {
    const note = activeForm.note.trim();
    if (!modalOpen || note.length < 3) {
      return;
    }
    const handle = window.setTimeout(() => {
      fetch("/api/ai/suggest-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: note, type: activeForm.type }),
      })
        .then(async (response) => {
          if (!response.ok) return;
          setSuggestion(await response.json());
        })
        .catch(() => undefined);
    }, 400);
    return () => window.clearTimeout(handle);
  }, [activeForm.note, activeForm.type, modalOpen]);

  function openEdit(transaction: Transaction) {
    setEditing(transaction);
    setForm({
      type: transaction.type,
      amount: String(transaction.amount),
      date: transaction.date,
      categoryId: transaction.category.id,
      note: transaction.note ?? "",
    });
    setOpen(true);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = {
      type: activeForm.type,
      amount: Number(activeForm.amount),
      date: activeForm.date,
      categoryId: activeForm.categoryId,
      note: activeForm.note,
    };
    const response = await fetch(editing ? `/api/transactions/${editing.id}` : "/api/transactions", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (!response.ok) {
      toast.error(body.error ?? "Could not save the transaction");
      return;
    }
    toast.success(editing ? "Transaction updated" : "Transaction added");
    setOpen(false);
    if (searchParams.get("new") === "1") {
      window.history.replaceState(null, "", "/transactions");
    }
    await load();
  }

  async function onDelete(id: string) {
    const response = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    if (!response.ok) {
      toast.error("Could not delete the transaction");
      return;
    }
    toast.success("Transaction deleted");
    await load();
  }

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Transactions</h1>
          <p className="text-sm text-muted-foreground">Add income and expenses, then filter the list.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const response = await fetch("/api/transactions/export");
              if (!response.ok) {
                toast.error("Could not export transactions");
                return;
              }
              const blob = await response.blob();
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = "transactions.csv";
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export CSV
          </Button>
          <Button type="button" onClick={openCreate}>
            Add transaction
          </Button>
        </div>
      </div>

      <Card className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <MonthSelect
          value={month}
          onChange={(value) => {
            setLoading(true);
            setMonth(value);
            setPage(1);
          }}
        />
        <Select
          aria-label="Filter by category"
          value={categoryId}
          onChange={(event) => {
            setCategoryId(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filter by type"
          value={type}
          onChange={(event) => {
            setType(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All types</option>
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </Select>
        <Input
          aria-label="Search transactions"
          placeholder="Search notes or categories"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </Card>

      {loading ? <p className="text-sm text-muted-foreground">Loading transactions…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          description="Add an expense or income entry for this month."
          action={
            <Button type="button" onClick={openCreate}>
              Add transaction
            </Button>
          }
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-border bg-card text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Note</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">{item.date}</td>
                  <td className="px-4 py-3">{item.category.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{item.note || "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={item.type === "INCOME" ? "success" : "neutral"}>{item.type}</Badge>
                  </td>
                  <td className={`px-4 py-3 font-medium tabular ${item.type === "INCOME" ? "text-success" : "text-foreground"}`}>
                    {item.type === "INCOME" ? "+" : "-"}
                    {formatINR(item.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <Button type="button" size="sm" variant="outline" onClick={() => openEdit(item)}>
                        Edit
                      </Button>
                      <Button type="button" size="sm" variant="danger" onClick={() => onDelete(item.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="flex items-center justify-between text-sm">
        <p className="text-muted-foreground">
          {total} transaction{total === 1 ? "" : "s"} · Page {page} of {pages}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      <Modal
        title={editing ? "Edit transaction" : "Add transaction"}
        open={modalOpen}
        onClose={() => {
          setOpen(false);
          if (searchParams.get("new") === "1") {
            window.history.replaceState(null, "", "/transactions");
          }
        }}
      >
        <form className="space-y-3" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="tx-type">Type</Label>
            <Select
              id="tx-type"
              value={activeForm.type}
              onChange={(event) => {
                const nextType = event.target.value as "INCOME" | "EXPENSE";
                setOpen(true);
                setForm({
                  ...activeForm,
                  type: nextType,
                  categoryId: categories.find((category) => category.type === nextType)?.id ?? "",
                });
              }}
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-amount">Amount</Label>
            <Input
              id="tx-amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={activeForm.amount}
              onChange={(event) => {
                setOpen(true);
                setForm({ ...activeForm, amount: event.target.value });
              }}
            />
          </div>
          <div>
            <Label htmlFor="tx-date">Date</Label>
            <Input
              id="tx-date"
              type="date"
              required
              value={activeForm.date}
              onChange={(event) => {
                setOpen(true);
                setForm({ ...activeForm, date: event.target.value });
              }}
            />
          </div>
          <div>
            <Label htmlFor="tx-category">Category</Label>
            <Select
              id="tx-category"
              required
              value={activeForm.categoryId}
              onChange={(event) => {
                setOpen(true);
                setForm({ ...activeForm, categoryId: event.target.value });
              }}
            >
              {filteredCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tx-note">Note</Label>
            <Textarea
              id="tx-note"
              value={activeForm.note}
              onChange={(event) => {
                setOpen(true);
                setForm({ ...activeForm, note: event.target.value });
              }}
            />
            {suggestion && modalOpen && activeForm.note.trim().length >= 3 ? (
              <button
                type="button"
                className="mt-2 flex w-full items-center justify-between rounded-xl border border-border bg-muted/50 px-3 py-2 text-left text-xs"
                onClick={() => {
                  setOpen(true);
                  setForm({ ...activeForm, categoryId: suggestion.categoryId });
                }}
              >
                <span>
                  Suggested category: <strong>{suggestion.categoryName}</strong> ·{" "}
                  {Math.round(suggestion.confidence * 100)}% confidence
                </span>
                <SourceBadge source={suggestion.source} />
              </button>
            ) : null}
          </div>
          <Button className="w-full" type="submit">
            {editing ? "Save changes" : "Add transaction"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
