"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon, ICON_OPTIONS } from "@/components/category-icon";

type Category = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
  icon: string;
  isDefault: boolean;
};

export function CategoriesClient() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [color, setColor] = useState("#0f766e");
  const [icon, setIcon] = useState("circle-ellipsis");

  async function load() {
    try {
      const response = await fetch("/api/categories");
      if (!response.ok) throw new Error("Could not load categories");
      const payload = await response.json();
      setItems(payload.items);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load categories");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/categories")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load categories");
        return response.json();
      })
      .then((payload) => {
        if (!cancelled) {
          setItems(payload.items);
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
    const response = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, type, color, icon }),
    });
    const body = await response.json();
    if (!response.ok) {
      toast.error(body.error ?? "Could not create the category");
      return;
    }
    toast.success("Category added");
    setName("");
    await load();
  }

  async function onDelete(id: string) {
    const response = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    const body = await response.json();
    if (!response.ok) {
      toast.error(body.error ?? "Could not delete the category");
      return;
    }
    toast.success("Category deleted");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Categories</h1>
        <p className="text-sm text-muted-foreground">Default categories are created with your account. Add your own anytime.</p>
      </div>

      <Card>
        <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-5" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="cat-type">Type</Label>
            <Select
              id="cat-type"
              value={type}
              onChange={(event) => setType(event.target.value as "INCOME" | "EXPENSE")}
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="cat-color">Colour</Label>
            <Input id="cat-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="cat-icon">Icon</Label>
            <Select id="cat-icon" value={icon} onChange={(event) => setIcon(event.target.value)}>
              {ICON_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit">Add category</Button>
          </div>
        </form>
      </Card>

      {loading ? <p className="text-sm text-muted-foreground">Loading categories…</p> : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((category) => (
          <Card key={category.id} className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full text-white"
                style={{ background: category.color }}
              >
                <CategoryIcon name={category.icon} className="h-4 w-4" />
              </span>
              <div>
                <p className="font-medium">{category.name}</p>
                <div className="mt-1 flex gap-2">
                  <Badge>{category.type}</Badge>
                  {category.isDefault ? <Badge>Default</Badge> : null}
                </div>
              </div>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => onDelete(category.id)}>
              Delete
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
