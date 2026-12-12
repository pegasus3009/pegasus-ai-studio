// Payment amounts are stored in their own currency (VND, USD or PI) and must never be added across currencies.

/** "1.234.000đ" for VND, "$12.34" for USD, "22.02 π" for PI. */
export function formatMoney(amount: number | string | null | undefined, currency: string | null | undefined): string {
  const n = Number(amount ?? 0) || 0;
  switch ((currency ?? "").toUpperCase()) {
    case "VND":
      return `${Math.round(n).toLocaleString("vi-VN")}đ`;
    case "PI":
      return `${Number(n.toFixed(4))} π`;
    case "USD":
      return `$${n.toFixed(2)}`;
    default:
      return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency ?? ""}`.trim();
  }
}

const CURRENCY_ORDER = ["VND", "USD", "PI"];

/** Totals per currency, in a fixed order (VND, USD, PI, then any other). */
export function sumByCurrency<T extends { amount: number | string; currency: string | null }>(
  rows: T[],
): { currency: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const r of rows) {
    const currency = (r.currency ?? "").toUpperCase() || "?";
    const cur = map.get(currency) ?? { total: 0, count: 0 };
    map.set(currency, { total: cur.total + (Number(r.amount) || 0), count: cur.count + 1 });
  }
  const rank = (c: string) => (CURRENCY_ORDER.includes(c) ? CURRENCY_ORDER.indexOf(c) : CURRENCY_ORDER.length);
  return Array.from(map.entries())
    .map(([currency, v]) => ({ currency, ...v }))
    .sort((a, b) => rank(a.currency) - rank(b.currency) || a.currency.localeCompare(b.currency));
}
