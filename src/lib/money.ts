import { currencyMeta } from "@/lib/currency";

export function toAmount(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value && typeof value === "object" && "toNumber" in value) {
    const parsed = (value as { toNumber: () => number }).toNumber();
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value: unknown, currency = "INR", compact = false): string {
  const meta = currencyMeta(currency);
  const amount = roundMoney(toAmount(value));
  const fractionDigits = meta.code === "JPY" ? 0 : compact ? 0 : 2;
  return new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: meta.code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(amount);
}

export function formatINR(value: unknown, compact = false): string {
  return formatMoney(value, "INR", compact);
}

export function formatINRNumber(value: unknown): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundMoney(toAmount(value)));
}
