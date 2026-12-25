export const SUPPORTED_CURRENCIES = [
  { code: "INR", label: "Indian rupee", symbol: "₹", locale: "en-IN" },
  { code: "USD", label: "US dollar", symbol: "$", locale: "en-US" },
  { code: "EUR", label: "Euro", symbol: "€", locale: "en-IE" },
  { code: "GBP", label: "British pound", symbol: "£", locale: "en-GB" },
  { code: "AUD", label: "Australian dollar", symbol: "A$", locale: "en-AU" },
  { code: "CAD", label: "Canadian dollar", symbol: "C$", locale: "en-CA" },
  { code: "SGD", label: "Singapore dollar", symbol: "S$", locale: "en-SG" },
  { code: "AED", label: "UAE dirham", symbol: "د.إ", locale: "en-AE" },
  { code: "JPY", label: "Japanese yen", symbol: "¥", locale: "ja-JP" },
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number]["code"];

export function isCurrencyCode(value: string): value is CurrencyCode {
  return SUPPORTED_CURRENCIES.some((item) => item.code === value);
}

export function currencyMeta(code: string) {
  return SUPPORTED_CURRENCIES.find((item) => item.code === code) ?? SUPPORTED_CURRENCIES[0];
}
