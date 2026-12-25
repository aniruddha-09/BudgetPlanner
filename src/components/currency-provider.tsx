"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { formatMoney } from "@/lib/money";

type CurrencyContextValue = {
  currency: string;
  format: (value: unknown, compact?: boolean) => string;
  refresh: () => Promise<void>;
};

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "INR",
  format: (value, compact) => formatMoney(value, "INR", compact),
  refresh: async () => undefined,
});

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const [currency, setCurrency] = useState("INR");

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    fetch("/api/settings")
      .then(async (response) => (response.ok ? response.json() : null))
      .then((payload: { currency?: string } | null) => {
        if (!cancelled && payload?.currency) setCurrency(payload.currency);
      })
      .catch(() => undefined);
    function onRefresh() {
      fetch("/api/settings")
        .then(async (response) => (response.ok ? response.json() : null))
        .then((payload: { currency?: string } | null) => {
          if (payload?.currency) setCurrency(payload.currency);
        })
        .catch(() => undefined);
    }
    window.addEventListener("budgetplanner:refresh", onRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener("budgetplanner:refresh", onRefresh);
    };
  }, [status]);

  const value = useMemo(
    () => ({
      currency,
      format: (amount: unknown, compact?: boolean) => formatMoney(amount, currency, compact),
      refresh: async () => {
        const response = await fetch("/api/settings");
        if (!response.ok) return;
        const payload = (await response.json()) as { currency?: string };
        if (payload.currency) setCurrency(payload.currency);
      },
    }),
    [currency],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
