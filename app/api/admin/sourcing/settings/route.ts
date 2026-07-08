import { eq } from "drizzle-orm";
import { sourcingDb, schema } from "@/db/client";
import type { Basis } from "@/lib/calc";
import { requireAdmin } from "@/lib/require-admin";

const { settings } = schema;

async function getSettings() {
  const [row] = await sourcingDb.select().from(settings).where(eq(settings.id, 1));
  return row ?? { id: 1, targetPct: 10, targetBasis: "price" as Basis };
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    return Response.json(await getSettings());
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { targetPct = 10, targetBasis = "price" } = await request.json();
    await sourcingDb.insert(settings)
      .values({ id: 1, targetPct: +targetPct, targetBasis })
      .onConflictDoUpdate({ target: settings.id, set: { targetPct: +targetPct, targetBasis } });
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
