import { desc, eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { inventoryMovements, products } = schema;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    // Stock levels: sum of quantities per product
    const levels = await sourcingDb
      .select({
        productId: inventoryMovements.productId,
        onHand: sql<number>`SUM(${inventoryMovements.quantity})`.as("on_hand"),
      })
      .from(inventoryMovements)
      .groupBy(inventoryMovements.productId);

    // All products
    const prods = await sourcingDb.select({ id: products.id, name: products.name, brand: products.brand }).from(products);

    // Recent movements (latest 200)
    const movements = await sourcingDb
      .select()
      .from(inventoryMovements)
      .orderBy(desc(inventoryMovements.createdAt))
      .limit(200);

    const levelMap: Record<string, number> = {};
    for (const l of levels) levelMap[l.productId] = l.onHand ?? 0;

    return Response.json({ products: prods, levels: levelMap, movements });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { productId, type, quantity, note, reference } = await req.json();
    if (!productId || !type || quantity === undefined) {
      return Response.json({ error: "productId, type and quantity are required" }, { status: 400 });
    }
    const row = {
      id: `inv_${randomUUID().slice(0, 8)}`,
      productId, type,
      quantity: Number(quantity),
      note: note ?? null,
      reference: reference ?? null,
    };
    await sourcingDb.insert(inventoryMovements).values(row);
    return Response.json(row, { status: 201 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
