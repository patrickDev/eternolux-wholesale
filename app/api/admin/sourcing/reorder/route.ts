import { sql } from "drizzle-orm";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { products, suppliers, listings, inventoryMovements, demandRecords } = schema;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const [prods, orderTotals, sellPrices, stockLevels, demandTotals, periods] = await Promise.all([
      sourcingDb.query.products.findMany({
        with: { suppliers: true },
        orderBy: (t, { asc }) => [asc(t.name)],
      }),

      // Units ordered + total cost paid per product
      sourcingDb
        .select({
          productId: suppliers.productId,
          totalOrdered: sql<number>`SUM(${suppliers.units})`.as("total_ordered"),
          totalCost:    sql<number>`SUM(${suppliers.units} * (${suppliers.buyPrice} + ${suppliers.inboundShipping}))`.as("total_cost"),
        })
        .from(suppliers)
        .groupBy(suppliers.productId),

      // Average / min / max sell price per product (from listings)
      sourcingDb
        .select({
          productId:    listings.productId,
          avgSellPrice: sql<number>`AVG(${listings.sellPrice})`.as("avg_sell_price"),
          minSellPrice: sql<number>`MIN(${listings.sellPrice})`.as("min_sell_price"),
          maxSellPrice: sql<number>`MAX(${listings.sellPrice})`.as("max_sell_price"),
        })
        .from(listings)
        .groupBy(listings.productId),

      // Current stock from inventory movements
      sourcingDb
        .select({
          productId: inventoryMovements.productId,
          onHand:    sql<number>`SUM(${inventoryMovements.quantity})`.as("on_hand"),
        })
        .from(inventoryMovements)
        .groupBy(inventoryMovements.productId),

      // Revenue + units sold from demand records
      sourcingDb
        .select({
          productId:    demandRecords.productId,
          totalRevenue: sql<number>`SUM(${demandRecords.revenue})`.as("total_revenue"),
          unitsSold:    sql<number>`SUM(${demandRecords.unitsSold})`.as("units_sold"),
        })
        .from(demandRecords)
        .groupBy(demandRecords.productId),

      // Sales period: earliest start → latest end
      sourcingDb
        .select({
          productId: demandRecords.productId,
          firstSale: sql<string>`MIN(${demandRecords.periodStart})`.as("first_sale"),
          lastSale:  sql<string>`MAX(${demandRecords.periodEnd})`.as("last_sale"),
        })
        .from(demandRecords)
        .groupBy(demandRecords.productId),
    ]);

    const orderMap: Record<string, { totalOrdered: number; totalCost: number }> = {};
    for (const r of orderTotals) orderMap[r.productId] = { totalOrdered: r.totalOrdered ?? 0, totalCost: r.totalCost ?? 0 };

    const sellMap: Record<string, { avg: number; min: number; max: number }> = {};
    for (const r of sellPrices) sellMap[r.productId] = { avg: r.avgSellPrice ?? 0, min: r.minSellPrice ?? 0, max: r.maxSellPrice ?? 0 };

    const stockMap: Record<string, number> = {};
    for (const r of stockLevels) stockMap[r.productId] = r.onHand ?? 0;

    const demandMap: Record<string, { totalRevenue: number; unitsSold: number }> = {};
    for (const r of demandTotals) demandMap[r.productId] = { totalRevenue: r.totalRevenue ?? 0, unitsSold: r.unitsSold ?? 0 };

    const periodMap: Record<string, { firstSale: string; lastSale: string }> = {};
    for (const r of periods) periodMap[r.productId] = { firstSale: r.firstSale, lastSale: r.lastSale };

    const rows = prods.map((p) => {
      const { totalOrdered, totalCost } = orderMap[p.id] ?? { totalOrdered: 0, totalCost: 0 };
      const { totalRevenue, unitsSold }  = demandMap[p.id] ?? { totalRevenue: 0, unitsSold: 0 };
      const { firstSale, lastSale }      = periodMap[p.id] ?? { firstSale: "", lastSale: "" };
      const sellPrice                    = sellMap[p.id] ?? { avg: 0, min: 0, max: 0 };

      // Stock: inventory movements if logged, else ordered − sold
      const onHand = p.id in stockMap
        ? (stockMap[p.id] ?? 0)
        : Math.max(0, totalOrdered - unitsSold);

      const costPerUnit = totalOrdered > 0 ? totalCost / totalOrdered : 0;
      const cogs        = unitsSold * costPerUnit;          // cost of goods sold
      const benefit     = totalRevenue - cogs;              // profit on sold units
      const margin      = totalRevenue > 0 ? (benefit / totalRevenue) * 100 : 0;
      const sellThrough = totalOrdered > 0 ? (unitsSold / totalOrdered) * 100 : 0;

      const supplierNames = [...new Set(p.suppliers.map((s) => s.name))];
      const lastSupplier  = p.suppliers.length
        ? [...p.suppliers].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
        : null;

      const profitable = benefit > 0;
      const lowStock   = onHand <= 5;
      let recommendation: "Reorder" | "Hold" | "Monitor" | "Discontinue";
      if (profitable && lowStock) recommendation = "Reorder";
      else if (profitable)        recommendation = "Hold";
      else if (onHand === 0)      recommendation = "Discontinue";
      else                        recommendation = "Monitor";

      return {
        id: p.id, name: p.name, brand: p.brand, category: p.category, status: p.status,
        supplierNames,
        totalOrdered, totalCost, costPerUnit,
        sellPriceAvg: sellPrice.avg, sellPriceMin: sellPrice.min, sellPriceMax: sellPrice.max,
        onHand, totalRevenue, unitsSold, cogs, benefit, margin, sellThrough,
        firstSale, lastSale, recommendation,
        lastSupplier: lastSupplier
          ? { name: lastSupplier.name, contact: lastSupplier.contact, buyPrice: lastSupplier.buyPrice, inboundShipping: lastSupplier.inboundShipping }
          : null,
        sellRank: 0,
      };
    });

    // Global sell rank by units sold
    const ranked = [...rows].sort((a, b) => b.unitsSold - a.unitsSold);
    ranked.forEach((r, i) => { r.sellRank = i + 1; });

    return Response.json(rows);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
