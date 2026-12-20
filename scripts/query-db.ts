import { config } from "dotenv";
import { desc, sql } from "drizzle-orm";
import { sourcingDb, schema } from "../db/client";

config({ path: ".env.local" });

const { platforms, products, settings, inventoryMovements, proformas, demandRecords } = schema;

async function main() {
  console.log("\n=== PLATFORMS ===");
  const pf = await sourcingDb.select().from(platforms);
  console.table(pf.map(r => ({ id: r.id, name: r.name, fee_pct: r.feePct, fee_flat: r.feeFlat })));

  console.log("\n=== PRODUCTS (with suppliers & listings) ===");
  const prods = await sourcingDb.query.products.findMany({ with: { suppliers: true, listings: true } });
  console.table(prods.map(p => ({
    id: p.id, name: p.name, brand: p.brand ?? "-", status: p.status,
    consent: p.consent, suppliers: p.suppliers.length, listings: p.listings.length,
  })));

  console.log("\n=== SETTINGS ===");
  const [s] = await sourcingDb.select().from(settings);
  console.table([s ?? { id: 1, targetPct: 10, targetBasis: "price" }]);

  console.log("\n=== INVENTORY (stock levels) ===");
  const levels = await sourcingDb
    .select({ productId: inventoryMovements.productId, onHand: sql<number>`SUM(${inventoryMovements.quantity})` })
    .from(inventoryMovements)
    .groupBy(inventoryMovements.productId);
  console.table(levels.length ? levels : [{ note: "no movements yet" }]);

  console.log("\n=== PROFORMAS ===");
  const pfs = await sourcingDb.query.proformas.findMany({ with: { items: true }, orderBy: [desc(proformas.createdAt)] });
  console.table(pfs.length ? pfs.map(p => ({ id: p.id, supplier: p.supplierName, status: p.status, items: p.items.length, currency: p.currency })) : [{ note: "no proformas yet" }]);

  console.log("\n=== DEMAND RECORDS ===");
  const demand = await sourcingDb.select().from(demandRecords).orderBy(desc(demandRecords.periodStart));
  console.table(demand.length ? demand.map(d => ({ id: d.id, productId: d.productId, period: `${d.periodStart} → ${d.periodEnd}`, unitsSold: d.unitsSold, revenue: d.revenue })) : [{ note: "no demand records yet" }]);

  console.log("\n=== SUMMARY ===");
  console.table([{
    platforms: pf.length,
    products: prods.length,
    suppliers: prods.reduce((n, p) => n + p.suppliers.length, 0),
    listings: prods.reduce((n, p) => n + p.listings.length, 0),
    inventory_movements: levels.length,
    proformas: pfs.length,
    demand_records: demand.length,
  }]);
}

main().catch(console.error);
