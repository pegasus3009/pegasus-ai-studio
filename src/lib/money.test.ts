import { describe, expect, it } from "vitest";
import { formatMoney, sumByCurrency } from "./money";

describe("revenue per currency", () => {
  it("never adds different currencies together", () => {
    const totals = sumByCurrency([
      { amount: 30000, currency: "VND" },
      { amount: "460000", currency: "VND" },
      { amount: 12.34, currency: "USD" },
      { amount: 22.02, currency: "PI" },
    ]);
    expect(totals).toEqual([
      { currency: "VND", total: 490000, count: 2 },
      { currency: "USD", total: 12.34, count: 1 },
      { currency: "PI", total: 22.02, count: 1 },
    ]);
  });

  it("formats each currency its own way", () => {
    expect(formatMoney(1234000, "VND")).toBe("1.234.000đ");
    expect(formatMoney(12.34, "USD")).toBe("$12.34");
    expect(formatMoney(22.02, "PI")).toBe("22.02 π");
  });
});
