// lib/calc.ts — the single source of truth for EternoLux sourcing math.
// Framework-free and side-effect-free so it can be imported by the Express API,
// the Next.js admin, and the test suite. Mirrors the prototype exactly.

export type Basis = "price" | "cost";

export interface PlatformLike { name: string; feePct: number; feeFlat: number; }
export interface SupplierLike { name: string; buyPrice: number; inboundShipping: number; units: number; sourcedDate?: string | null; }
export interface ListingLike { platformId: string; sellPrice: number; }

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const ceilCents = (n: number) => Math.ceil((n - 1e-9) * 100) / 100;

/** Platform's cut of a sale: percentage of price + any flat fee. */
export function feeAmount(pf: PlatformLike, sell: number): number {
  return sell * (pf.feePct / 100) + pf.feeFlat;
}

/** Delivered unit cost from a supplier. */
export function landed(s: SupplierLike): number {
  return (s.buyPrice || 0) + (s.inboundShipping || 0);
}

/** The supplier with the lowest landed cost (your best-case sourcing). */
export function cheapestSupplier(suppliers: SupplierLike[]): (SupplierLike & { landed: number }) | null {
  let best: (SupplierLike & { landed: number }) | null = null;
  for (const s of suppliers) {
    const l = landed(s);
    if (!best || l < best.landed) best = { ...s, landed: l };
  }
  return best;
}

export interface ProfitResult { landed: number; sell: number; fee: number; profit: number; margin: number; roi: number; }

/** Profit of selling one unit (bought at `landedCost`) on `pf` at `sell`. */
export function unitProfit(pf: PlatformLike, landedCost: number, sell: number): ProfitResult {
  const fee = feeAmount(pf, sell);
  const profit = sell - landedCost - fee;
  return {
    landed: landedCost,
    sell,
    fee,
    profit,
    margin: sell > 0 ? (profit / sell) * 100 : 0,
    roi: landedCost > 0 ? (profit / landedCost) * 100 : 0,
  };
}

/**
 * Lowest selling price that still clears the benefit target AFTER the platform
 * fee — the number the tool prints as "Min list price".
 *
 *   basis "price" (target margin m of the sale):
 *     sell = (landed + flat) / (1 - feePct - m)
 *   basis "cost" (target markup m of the cost):
 *     sell = (landed*(1+m) + flat) / (1 - feePct)
 *
 * Returns Infinity when the platform fee alone meets/exceeds the target
 * (i.e. no price can satisfy it).
 */
export function minPrice(pf: PlatformLike, landedCost: number, targetPct: number, basis: Basis): number {
  const f = pf.feePct / 100;
  const flat = pf.feeFlat;
  const m = targetPct / 100;
  if (basis === "cost") {
    const denom = 1 - f;
    return denom <= 0 ? Infinity : (landedCost * (1 + m) + flat) / denom;
  }
  const denom = 1 - f - m;
  return denom <= 0 ? Infinity : (landedCost + flat) / denom;
}

export interface Verdict { min: number; ok: boolean; short: number; impossible: boolean; }

/** Compare a listing's price to the minimum it needs to clear the target. */
export function verdict(pf: PlatformLike, landedCost: number, sell: number, targetPct: number, basis: Basis): Verdict {
  const raw = minPrice(pf, landedCost, targetPct, basis);
  if (!isFinite(raw)) return { min: Infinity, ok: false, short: Infinity, impossible: true };
  const min = ceilCents(raw);
  return { min, ok: sell >= min - 0.005, short: Math.max(0, min - sell), impossible: false };
}

/** Decorate one product across all its listings (product × platform rows). */
export function catalogRows(
  product: { id: string; name: string; suppliers: SupplierLike[]; listings: ListingLike[] },
  platformsById: Record<string, PlatformLike>,
  targetPct: number,
  basis: Basis,
) {
  const cs = cheapestSupplier(product.suppliers);
  const landedCost = cs ? cs.landed : 0;
  const units = product.suppliers.reduce((a, s) => a + (s.units || 0), 0);
  return product.listings.map((l) => {
    const pf = platformsById[l.platformId] ?? { name: "—", feePct: 0, feeFlat: 0 };
    const p = unitProfit(pf, landedCost, l.sellPrice);
    return {
      productId: product.id,
      platform: pf.name,
      ...p,
      units,
      verdict: verdict(pf, landedCost, l.sellPrice, targetPct, basis),
      cheapestSupplier: cs?.name ?? null,
    };
  });
}
