# EternoLux Sourcing — from prototype to production

Turns the HTML tool into a real feature in your EternoLux stack: **Turso** database,
**Drizzle** ORM, **Express** API, **Clerk**-gated **Next.js** admin. The profit and
minimum-price math lives in one shared, unit-tested module so the numbers are
identical in the API, the admin, and the tests.

## Files

```
db/schema.ts              Drizzle tables: platforms, products, suppliers, listings, settings
db/client.ts              Dedicated Turso connection (its own DB)
db/seed.ts                Insert the 4 platforms + default 10% target
lib/calc.ts               Pure profit + min-price engine (single source of truth)
lib/calc.test.ts          Vitest suite (locks the $21.37 eBay example, etc.)
server/sourcing.routes.ts Express CRUD + /catalog, gated to admins via Clerk
web/sourcing-api.ts       Typed fetch client (attaches Clerk token)
web/admin-sourcing-page.tsx   app/admin/sourcing/page.tsx  (server gate)
web/SourcingCatalog.tsx   app/admin/sourcing/SourcingCatalog.tsx (client island)
drizzle.config.ts         Migration config for the sourcing DB
.env.example              Env vars
```

## Data model

```
platforms ──< listings >── products ──< suppliers
                (sell price)   (name, brand,   (name, date sourced,
   (fee % + flat)              category, …)     buy, inbound ship, units)
```

A **product** carries its cost side (many `suppliers`, each with a sourcing date
and price) and its revenue side (many `listings`, one per platform, each with its
own price). Fees live on the **platform**, so a rate change updates every listing
at once. Profit per row = `sellPrice − cheapestLanded − platformFee`.

## Build steps

1. **Create the database** (its own, isolated):
   ```bash
   turso db create eternolux-sourcing
   turso db show eternolux-sourcing --url          # -> SOURCING_DATABASE_URL
   turso db tokens create eternolux-sourcing        # -> SOURCING_DATABASE_AUTH_TOKEN
   ```
   Copy `.env.example` to `.env` and fill it in. (One DB instead? Point these at
   your main creds — the `sourcing_` prefix keeps tables separate.)

2. **Migrate & seed:**
   ```bash
   npx drizzle-kit generate --config=drizzle.config.ts
   npx drizzle-kit migrate  --config=drizzle.config.ts
   npx tsx db/seed.ts
   ```
   In `db/client.ts`, run `PRAGMA foreign_keys = ON;` once per connection if you
   want supplier/listing cascade-deletes enforced:
   `await sourcingClient.execute("PRAGMA foreign_keys = ON;")`.

3. **Mount the API** in your Express app:
   ```ts
   import { clerkMiddleware } from "@clerk/express";
   import { sourcingRouter } from "./server/sourcing.routes";
   app.use(clerkMiddleware());
   app.use("/api/admin/sourcing", sourcingRouter);
   ```
   `requireAdmin` checks `sessionClaims.metadata.role === "admin"`. Set that on
   your own Clerk user (Users → Metadata → `{"role":"admin"}`), or swap it for a
   user-ID allowlist.

4. **Add the admin page** at `app/admin/sourcing/`:
   drop in `page.tsx` and `SourcingCatalog.tsx`, alias `@/lib/sourcing-api` to
   `web/sourcing-api.ts`. The server component redirects non-admins; the client
   island loads `/catalog` and renders sortable product × platform rows with the
   min-price verdicts.

5. **Test the math:**
   ```bash
   npx vitest run lib/calc.test.ts
   ```

## Porting the rest of the UI

`SourcingCatalog.tsx` is deliberately minimal — it proves the data path. To reach
prototype parity, port these into React, calling the API client where the tool
called `window.storage`:
- **Add / edit product form** → `api.createProduct` / `api.updateProduct`
- **Platform manager** → `api.listPlatforms` / `create` / `update` / `delete`
- **Supplier detail expander** → import `unitProfit`, `verdict` from `lib/calc`
- **Benefit target bar** → `api.saveSettings`

Reuse the prototype's CSS/markup verbatim; only the persistence layer changes.

## Notes

- **Money precision:** prices are `REAL` here to match the prototype. For strict
  accounting, store integer **cents** (`integer`) and divide at the edges;
  `lib/calc` stays the same, just feed it dollars.
- **One source of truth:** never recompute profit in a component — always call
  `lib/calc`. The API's `/catalog` already returns decorated rows for read views.
- **Migrating existing prototype data:** export the tool's CSV, or read its
  `localStorage` JSON, and POST each product to `/products` (the shape matches:
  `{name, brand, category, status, consent, notes, suppliers[], listings[]}`).
```
