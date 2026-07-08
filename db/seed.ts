// db/seed.ts — run once after migrating: `tsx db/seed.ts`
// Inserts your four channels with current (2026) beauty-category fees + the
// default 10% benefit target. Adjust fees anytime in the admin's Platform manager.
import { sourcingDb, schema } from "./client";

async function main() {
  await sourcingDb.insert(schema.platforms).values([
    { id: "pl_tiktok",  name: "TikTok Shop", feePct: 8,     feeFlat: 0 },
    { id: "pl_ebay",    name: "eBay",        feePct: 13.25, feeFlat: 0.4 },
    { id: "pl_walmart", name: "Walmart",     feePct: 15,    feeFlat: 0 }, // beauty >$10 (8% if <=$10)
    { id: "pl_amazon",  name: "Amazon",      feePct: 15,    feeFlat: 0 }, // beauty >$10; includes processing
  ]).onConflictDoNothing();

  await sourcingDb.insert(schema.settings)
    .values({ id: 1, targetPct: 10, targetBasis: "price" })
    .onConflictDoNothing();

  console.log("Seeded platforms + settings.");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
