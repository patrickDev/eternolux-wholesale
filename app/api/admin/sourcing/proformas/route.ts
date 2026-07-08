import { desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { proformas, proformaItems } = schema;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const all = await sourcingDb.query.proformas.findMany({
      with: { items: true },
      orderBy: [desc(proformas.createdAt)],
    });
    return Response.json(all);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { supplierName, status = "draft", expectedDate, currency = "USD", notes, items = [] } = await req.json();
    if (!supplierName) return Response.json({ error: "supplierName required" }, { status: 400 });

    const pfId = `pf_${randomUUID().slice(0, 8)}`;
    await sourcingDb.transaction(async (tx) => {
      await tx.insert(proformas).values({ id: pfId, supplierName, status, expectedDate, currency, notes });
      for (const item of items) {
        await tx.insert(proformaItems).values({
          id: `pfi_${randomUUID().slice(0, 8)}`,
          proformaId: pfId,
          productId: item.productId ?? null,
          productName: item.productName,
          quantity: +item.quantity || 0,
          unitPrice: +item.unitPrice || 0,
        });
      }
    });

    const created = await sourcingDb.query.proformas.findFirst({
      where: (t, { eq }) => eq(t.id, pfId),
      with: { items: true },
    });
    return Response.json(created, { status: 201 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
