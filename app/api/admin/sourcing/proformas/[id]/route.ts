import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { proformas, proformaItems } = schema;

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    const { supplierName, status, expectedDate, currency, notes, items = [] } = await req.json();

    await sourcingDb.transaction(async (tx) => {
      await tx.update(proformas)
        .set({ supplierName, status, expectedDate, currency, notes, updatedAt: new Date() })
        .where(eq(proformas.id, id));
      await tx.delete(proformaItems).where(eq(proformaItems.proformaId, id));
      for (const item of items) {
        await tx.insert(proformaItems).values({
          id: `pfi_${randomUUID().slice(0, 8)}`,
          proformaId: id,
          productId: item.productId ?? null,
          productName: item.productName,
          quantity: +item.quantity || 0,
          unitPrice: +item.unitPrice || 0,
        });
      }
    });

    const updated = await sourcingDb.query.proformas.findFirst({
      where: (t, { eq }) => eq(t.id, id),
      with: { items: true },
    });
    return Response.json(updated);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    await sourcingDb.delete(proformas).where(eq(proformas.id, id));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
