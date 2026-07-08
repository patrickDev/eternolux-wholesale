# Wholesale App Memory

## Auth & Roles
- Single Clerk account shared across wholesale app and eternolux (main app)
- Role field: `publicMetadata.role === "superadmin"` — used in ALL auth checks
- Set in Clerk dashboard: Users → [user] → Public metadata → `{ "role": "superadmin" }`
- Clerk default JWT v2 does NOT include publicMetadata in sessionClaims — must use `currentUser()` to read roles
- Shared auth helper: `lib/require-admin.ts` — all API routes import from here

## Key Files
- Auth guard (page): `app/admin/sourcing/page.tsx`
- Auth guard (API): `lib/require-admin.ts`
- Proxy/middleware: `proxy.ts` (Next.js 16 uses "proxy" not "middleware")
- Client catalog: `app/admin/sourcing/SourcingCatalog.tsx`
- DB client: `db/client.ts`
- API routes: `app/api/admin/sourcing/`

## Stack
- Next.js 16.2.10 (uses `proxy.ts` instead of `middleware.ts`)
- @clerk/nextjs ^6
- Drizzle ORM + Turso (libsql)
- Tailwind CSS v4
- pnpm

## Production
- Domain: `wholesale.eternolux.com`
- Production Clerk keys commented out in `.env.local` — swap when deploying
