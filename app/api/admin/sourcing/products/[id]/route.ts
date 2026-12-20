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

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    const b = await request.json();
    await sourcingDb.transaction(async (tx) => {
      await tx.update(products).set({
        name: b.name, brand: b.brand, category: b.category, status: b.status,
        consent: !!b.consent, notes: b.notes, updatedAt: new Date(),
      }).where(eq(products.id, id));
      await tx.delete(suppliers).where(eq(suppliers.productId, id));
      await tx.delete(listings).where(eq(listings.productId, id));
      for (const s of b.suppliers ?? []) {
        await tx.insert(suppliers).values({
          id: `sup_${randomUUID().slice(0, 8)}`, productId: id, name: s.name, contact: s.contact,
          sourcedDate: s.sourcedDate ?? s.date, buyPrice: +s.buyPrice || +s.buy || 0,
          inboundShipping: +s.inboundShipping || +s.inship || 0, units: +s.units || +s.qty || 0,
        });
      }
      for (const l of (b.listings ?? []).filter((l: any) => l.platformId)) {
        await tx.insert(listings).values({
          id: `lst_${randomUUID().slice(0, 8)}`, productId: id,
          platformId: l.platformId, sellPrice: +l.sellPrice || +l.sell || 0,
        });
      }
    });
    return Response.json(await fullProduct(id));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    const { status } = await request.json();
    if (!status) return Response.json({ error: "status required" }, { status: 400 });
    await sourcingDb.update(products).set({ status, updatedAt: new Date() }).where(eq(products.id, id));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    await sourcingDb.delete(products).where(eq(products.id, id));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
