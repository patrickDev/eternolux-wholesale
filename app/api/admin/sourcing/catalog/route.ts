import { eq } from "drizzle-orm";
import { type NextRequest } from "next/server";
import { sourcingDb, schema } from "@/db/client";
import { catalogRows, type Basis } from "@/lib/calc";
import { requireAdmin } from "@/lib/require-admin";

const { platforms, products, settings } = schema;

async function getSettings() {
  const [row] = await sourcingDb.select().from(settings).where(eq(settings.id, 1));
  return row ?? { id: 1, targetPct: 10, targetBasis: "price" as Basis };
}

export async function GET(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const sp = request.nextUrl.searchParams;
    const s = await getSettings();
    const targetPct = sp.get("target") ? +sp.get("target")! : s.targetPct;
    const basis = (sp.get("basis") as Basis) ?? (s.targetBasis as Basis);

    const pf = await sourcingDb.select().from(platforms);
    const byId = Object.fromEntries(pf.map((p) => [p.id, p]));
    const prods = await sourcingDb.query.products.findMany({ with: { suppliers: true, listings: true } });

    const rows = prods.flatMap((p) =>
      catalogRows(
        {
          id: p.id, name: p.name,
          suppliers: p.suppliers.map((x) => ({
            name: x.name, buyPrice: x.buyPrice,
            inboundShipping: x.inboundShipping, units: x.units, sourcedDate: x.sourcedDate,
          })),
          listings: p.listings.map((x) => ({ platformId: x.platformId, sellPrice: x.sellPrice })),
        },
        byId, targetPct, basis,
      ).map((r) => ({ ...r, productName: p.name, brand: p.brand, category: p.category, status: p.status, consent: p.consent })),
    );

    return Response.json({ targetPct, basis, rows });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
