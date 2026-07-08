import { randomUUID } from "crypto";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { platforms } = schema;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json(await sourcingDb.select().from(platforms));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { name, feePct = 0, feeFlat = 0 } = await request.json();
    if (!name) return Response.json({ error: "name required" }, { status: 400 });
    const row = { id: `pl_${randomUUID().slice(0, 8)}`, name, feePct: +feePct, feeFlat: +feeFlat };
    await sourcingDb.insert(platforms).values(row);
    return Response.json(row, { status: 201 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
