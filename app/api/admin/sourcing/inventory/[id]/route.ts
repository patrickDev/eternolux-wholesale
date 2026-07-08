import { eq } from "drizzle-orm";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { inventoryMovements } = schema;

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { id } = await params;
    await sourcingDb.delete(inventoryMovements).where(eq(inventoryMovements.id, id));
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
