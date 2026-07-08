import { desc } from "drizzle-orm";
import { randomUUID } from "crypto";
import { sourcingDb, schema } from "@/db/client";
import { requireAdmin } from "@/lib/require-admin";

const { demandRecords, platforms } = schema;

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const [records, platformList] = await Promise.all([
      sourcingDb.query.demandRecords.findMany({
        orderBy: [desc(demandRecords.periodStart)],
      }),
      sourcingDb.select().from(platforms),
    ]);
    return Response.json({ records, platforms: platformList });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { productId, platformId, periodStart, periodEnd, unitsSold, revenue, notes } = await req.json();
    if (!productId || !periodStart || !periodEnd) {
      return Response.json({ error: "productId, periodStart and periodEnd are required" }, { status: 400 });
    }
    const row = {
      id: `dem_${randomUUID().slice(0, 8)}`,
      productId, platformId: platformId ?? null,
      periodStart, periodEnd,
      unitsSold: +unitsSold || 0,
      revenue: +revenue || 0,
      notes: notes ?? null,
    };
    await sourcingDb.insert(demandRecords).values(row);
    return Response.json(row, { status: 201 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Server error" }, { status: 500 });
  }
}
