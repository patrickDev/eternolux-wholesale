import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { products, suppliers, listings } = schema;

async function fullProduct(id: string) {
  return sourcingDb.query.products.findFirst({
    where: eq(products.id, id),
    with: { suppliers: true, listings: true },
  });
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json(
      await sourcingDb.query.products.findMany({ with: { suppliers: true, listings: true } })
    );
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const b = await request.json();
    if (!b.name) return Response.json({ error: "name required" }, { status: 400 });
    const pid = `sku_${randomUUID().slice(0, 8)}`;
    await sourcingDb.transaction(async (tx) => {
      await tx.insert(products).values({
        id: pid, name: b.name, brand: b.brand, category: b.category,
        status: b.status ?? "Active", consent: !!b.consent, notes: b.notes,
      });
      for (const s of b.suppliers ?? []) {
        await tx.insert(suppliers).values({
          id: `sup_${randomUUID().slice(0, 8)}`, productId: pid, name: s.name, contact: s.contact,
          sourcedDate: s.sourcedDate ?? s.date, buyPrice: +s.buyPrice || +s.buy || 0,
          inboundShipping: +s.inboundShipping || +s.inship || 0, units: +s.units || +s.qty || 0,
        });
      }
      for (const l of (b.listings ?? []).filter((l: any) => l.platformId)) {
        await tx.insert(listings).values({
          id: `lst_${randomUUID().slice(0, 8)}`, productId: pid,
          platformId: l.platformId, sellPrice: +l.sellPrice || +l.sell || 0,
        });
      }
    });
    return Response.json(await fullProduct(pid), { status: 201 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
