// lib/calc.test.ts — run with `vitest` (or adapt to Jest).
import { describe, it, expect } from "vitest";
import { feeAmount, landed, cheapestSupplier, unitProfit, minPrice, verdict } from "./calc";

const eBay = { name: "eBay", feePct: 13.25, feeFlat: 0.4 };
const amazon = { name: "Amazon", feePct: 15, feeFlat: 0 };

describe("feeAmount", () => {
  it("takes a percentage of the sale plus flat fee", () => {
    // 13% of 51 = 6.63 — the example from the prototype conversation
    expect(feeAmount({ name: "x", feePct: 13, feeFlat: 0 }, 51)).toBeCloseTo(6.63, 2);
    expect(feeAmount(eBay, 34.99)).toBeCloseTo(34.99 * 0.1325 + 0.4, 4);
  });
});

describe("landed & cheapestSupplier", () => {
  it("adds inbound shipping and picks the lowest", () => {
    const a = { name: "A", buyPrice: 14.5, inboundShipping: 1.25, units: 12 };
    const b = { name: "B", buyPrice: 13.75, inboundShipping: 1.1, units: 6 };
    expect(landed(a)).toBeCloseTo(15.75, 2);
    expect(cheapestSupplier([a, b])!.name).toBe("B");
    expect(cheapestSupplier([a, b])!.landed).toBeCloseTo(14.85, 2);
  });
});

describe("unitProfit", () => {
  it("profit = sell - landed - platform fee", () => {
    const r = unitProfit(amazon, 12.9, 28.99); // Amazon 15%
    expect(r.fee).toBeCloseTo(28.99 * 0.15, 4);
    expect(r.profit).toBeCloseTo(28.99 - 12.9 - 28.99 * 0.15, 4);
    expect(r.margin).toBeCloseTo((r.profit / 28.99) * 100, 4);
  });
});

describe("minPrice (margin basis)", () => {
  it("back-solves the fee-aware floor: $16 landed, eBay, 10% margin -> $21.37", () => {
    const raw = minPrice(eBay, 16.0, 10, "price"); // (16 + 0.40) / (1 - 0.1325 - 0.10)
    expect(raw).toBeCloseTo(16.4 / 0.7675, 4);
    expect(Math.ceil(raw * 100) / 100).toBeCloseTo(21.37, 2);
  });
  it("selling AT the min yields >= target margin", () => {
    const raw = minPrice(amazon, 12.0, 10, "price");
    const p = unitProfit(amazon, 12.0, raw);
    expect(p.margin).toBeGreaterThanOrEqual(9.99);
  });
  it("is Infinity when fee + target >= 100%", () => {
    expect(minPrice({ name: "z", feePct: 92, feeFlat: 0 }, 10, 10, "price")).toBe(Infinity);
  });
});

describe("minPrice (cost basis)", () => {
  it("guarantees profit >= target% of cost", () => {
    const landedCost = 10;
    const raw = minPrice(amazon, landedCost, 10, "cost"); // profit must be >= $1
    const p = unitProfit(amazon, landedCost, raw);
    expect(p.profit).toBeGreaterThanOrEqual(0.999);
  });
});

describe("verdict", () => {
  it("passes above the floor and fails below", () => {
    expect(verdict(eBay, 16, 22.0, 10, "price").ok).toBe(true);
    const low = verdict(eBay, 16, 20.0, 10, "price");
    expect(low.ok).toBe(false);
    expect(low.short).toBeGreaterThan(0);
  });
});
