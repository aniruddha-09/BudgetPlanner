"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/modal";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { useCurrency } from "@/components/currency-provider";

type Settings = {
  name: string;
  email: string;
  currency: string;
  monthlyIncomeTarget: number | null;
  savingsGoalPercent: number;
  themePreference: string;
};

export function SettingsClient() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { refresh } = useCurrency();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");

  async function load() {
    const response = await fetch("/api/settings");
    if (response.ok) setSettings(await response.json());
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((payload: Settings | null) => {
        if (!cancelled && payload) setSettings(payload);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (!response.ok) {
      toast.error("Could not save preferences");
      return;
    }
    setTheme(settings.themePreference);
    await refresh();
    window.dispatchEvent(new Event("budgetplanner:refresh"));
    toast.success("Preferences saved");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/settings/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: form.get("currentPassword"),
        nextPassword: form.get("nextPassword"),
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error ?? "Could not change password");
      return;
    }
    toast.success("Password updated");
    event.currentTarget.reset();
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/settings/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("emailPassword"),
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error ?? "Could not change email");
      return;
    }
    toast.success("Email updated. Sign in again if the session looks stale.");
    await load();
  }

  async function importCsv(file: File) {
    const response = await fetch("/api/transactions/import", {
      method: "POST",
      headers: { "Content-Type": "text/csv" },
      body: await file.text(),
    });
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error ?? "Could not import CSV");
      return;
    }
    toast.success(`Imported ${payload.imported} transactions`);
  }

  async function resetAccount() {
    const response = await fetch("/api/settings/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmation, restartOnboarding: true }),
    });
    const payload = await response.json();
    if (!response.ok) {
      toast.error(payload.error ?? "Could not reset the account");
      return;
    }
    setResetOpen(false);
    router.push("/onboarding");
    router.refresh();
  }

  if (!settings) return <p className="text-sm text-muted-foreground">Loading settings…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Profile, currency, categories, and account data.</p>
      </div>

      <Card>
        <h2 className="mb-4 text-base font-semibold">Preferences</h2>
        <form className="grid gap-3 md:grid-cols-2" onSubmit={savePreferences}>
          <div>
            <Label htmlFor="settings-name">Display name</Label>
            <Input id="settings-name" value={settings.name} onChange={(event) => setSettings({ ...settings, name: event.target.value })} />
          </div>
          <div>
            <Label htmlFor="settings-currency">Currency</Label>
            <Select
              id="settings-currency"
              value={settings.currency}
              onChange={(event) => setSettings({ ...settings, currency: event.target.value })}
            >
              {SUPPORTED_CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.symbol} {item.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="settings-income">Monthly income target</Label>
            <Input
              id="settings-income"
              type="number"
              value={settings.monthlyIncomeTarget ?? ""}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  monthlyIncomeTarget: event.target.value ? Number(event.target.value) : null,
                })
              }
            />
          </div>
          <div>
            <Label htmlFor="settings-goal">Savings goal %</Label>
            <Input
              id="settings-goal"
              type="number"
              value={settings.savingsGoalPercent}
              onChange={(event) => setSettings({ ...settings, savingsGoalPercent: Number(event.target.value) })}
            />
          </div>
          <div>
            <Label htmlFor="settings-theme">Theme</Label>
            <Select
              id="settings-theme"
              value={settings.themePreference}
              onChange={(event) => setSettings({ ...settings, themePreference: event.target.value })}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </div>
          <div className="flex items-end">
            <Button type="submit">Save preferences</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="mb-4 text-base font-semibold">Profile</h2>
        <form className="mb-4 grid gap-3 md:grid-cols-2" onSubmit={changeEmail}>
          <div>
            <Label htmlFor="settings-email">Email</Label>
            <Input id="settings-email" name="email" type="email" defaultValue={settings.email} />
          </div>
          <div>
            <Label htmlFor="settings-email-password">Password to confirm</Label>
            <Input id="settings-email-password" name="emailPassword" type="password" />
          </div>
          <Button type="submit">Update email</Button>
        </form>
        <form className="grid gap-3 md:grid-cols-2" onSubmit={changePassword}>
          <div>
            <Label htmlFor="current-password">Current password</Label>
            <Input id="current-password" name="currentPassword" type="password" />
          </div>
          <div>
            <Label htmlFor="next-password">New password</Label>
            <Input id="next-password" name="nextPassword" type="password" minLength={8} />
          </div>
          <Button type="submit">Change password</Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-base font-semibold">Categories and data</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => router.push("/categories")}>
            Manage categories
          </Button>
          <Button type="button" variant="outline" onClick={() => router.push("/onboarding")}>
            Re-run setup
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const response = await fetch("/api/transactions/export");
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
          <label className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-border px-4 text-sm">
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importCsv(file);
              }}
            />
          </label>
          <Button type="button" variant="danger" onClick={() => setResetOpen(true)}>
            Reset account
          </Button>
        </div>
      </Card>

      <Modal title="Reset account" open={resetOpen} onClose={() => setResetOpen(false)}>
        <p className="text-sm text-muted-foreground">
          This deletes your transactions, budgets, recurring items, and categories. Type START FRESH to confirm.
        </p>
        <Input className="mt-3" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        <Button className="mt-3 w-full" variant="danger" disabled={confirmation !== "START FRESH"} onClick={() => void resetAccount()}>
          Start fresh
        </Button>
      </Modal>
    </div>
  );
}
