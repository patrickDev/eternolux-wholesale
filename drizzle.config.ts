// drizzle.config.ts — generates & pushes migrations for the sourcing DB.
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

export default defineConfig({
  dialect: "turso",
  schema: "./db/schema.ts",
  out: "./drizzle/sourcing",
  dbCredentials: {
    url: process.env.SOURCING_DATABASE_URL!,
    authToken: process.env.SOURCING_DATABASE_AUTH_TOKEN,
  },
});
