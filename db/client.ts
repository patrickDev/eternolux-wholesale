// db/client.ts — a SEPARATE database connection for the sourcing module.
// This is what "create a different database" means in practice: its own Turso
// DB, its own credentials, isolated from the main EternoLux store.
//
// If you'd rather keep ONE database, just point these env vars at your main
// EternoLux Turso creds — the `sourcing_` table prefix keeps it collision-free.

import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const url = process.env.SOURCING_DATABASE_URL;
const authToken = process.env.SOURCING_DATABASE_AUTH_TOKEN;

if (!url) throw new Error("SOURCING_DATABASE_URL is not set");

export const sourcingClient = createClient({ url, authToken });
export const sourcingDb = drizzle(sourcingClient, { schema });
export { schema };
