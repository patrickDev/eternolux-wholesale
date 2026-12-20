// db/client.ts — sourcing module database connection (Turso / libSQL HTTP).
//
// Uses lazy initialisation: in Cloudflare Workers, process.env is populated
// per-request via AsyncLocalStorage, not at module load time. Creating the
// client eagerly at import time would always see undefined env vars and crash.

import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client/web";
import * as schema from "./schema";

export { schema };

type SourceDb = ReturnType<typeof drizzle<typeof schema>>;

let _db: SourceDb | null = null;

function getDb(): SourceDb {
  if (_db) return _db;
  const url = process.env.SOURCING_DATABASE_URL;
  const authToken = process.env.SOURCING_DATABASE_AUTH_TOKEN;
  if (!url) throw new Error("SOURCING_DATABASE_URL is not set");
  // @libsql/client/web uses the Fetch API — required for CF Workers (no Node.js http module)
  _db = drizzle(
    createClient({ url: url.replace(/^libsql:\/\//, "https://"), authToken }),
    { schema },
  );
  return _db;
}

// Proxy keeps the same import shape (sourcingDb.query.x, sourcingDb.insert…)
// while deferring the actual connection to the first request.
// Methods are bound to the real db instance so `this` is correct inside Drizzle internals.
export const sourcingDb = new Proxy({} as SourceDb, {
  get(_, prop) {
    const db = getDb();
    const val = (db as any)[prop];
    return typeof val === "function" ? val.bind(db) : val;
  },
});
