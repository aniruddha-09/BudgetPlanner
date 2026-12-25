"use client";

import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "");

    try {
      if (mode === "signup") {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Could not create the account");
        }
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        throw new Error("Invalid email or password");
      }

      toast.success(mode === "signup" ? "Account created" : "Signed in");
      router.push(mode === "signup" ? "/onboarding" : searchParams.get("from") || "/dashboard");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <p className="text-lg font-semibold">BudgetPlanner</p>
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-teal-300">Personal finance</p>
          <h2 className="mt-3 max-w-md text-4xl font-semibold tracking-tight">
            See cash flow, budgets, and savings in one calm workspace.
          </h2>
          <p className="mt-4 max-w-md text-sm text-slate-300">
            Track income and expenses in your currency, set monthly limits, and catch overspend before the month closes.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {["Income", "Budgets", "Insights"].map((item) => (
            <div key={item} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
              {item}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <p className="text-sm font-medium text-primary">BudgetPlanner</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {mode === "login" ? "Sign in" : "Create an account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login"
              ? "Use your own account, or try the demo workspace."
              : "Create a personal account, then choose currency, categories, and budgets."}
          </p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            {mode === "signup" ? (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input id="name" name="name" autoComplete="name" required minLength={2} />
              </div>
            ) : null}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={mode === "signup" ? 8 : 1}
              />
            </div>
            {error ? (
              <p className="text-sm text-danger" role="alert">
                {error}
              </p>
            ) : null}
            <Button className="w-full" type="submit" disabled={pending}>
              {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </Button>
            {mode === "login" ? (
              <Button
                className="w-full"
                type="button"
                variant="outline"
                data-testid="try-demo"
                disabled={pending}
                onClick={async () => {
                  setPending(true);
                  setError(null);
                  const result = await signIn("credentials", {
                    email: "demo@budgetplanner.app",
                    password: "Demo@1234",
                    redirect: false,
                  });
                  setPending(false);
                  if (result?.error) {
                    setError("Could not open the demo account");
                    return;
                  }
                  router.push("/dashboard");
                  router.refresh();
                }}
              >
                Try Demo Account
              </Button>
            ) : null}
          </form>

          <p className="mt-4 text-sm text-muted-foreground">
            {mode === "login" ? (
              <>
                New here?{" "}
                <Link className="font-medium text-primary" href="/signup">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link className="font-medium text-primary" href="/login">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
