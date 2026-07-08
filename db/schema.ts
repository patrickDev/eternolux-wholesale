// db/schema.ts — EternoLux Sourcing module (Drizzle + libSQL/Turso)
// Tables are prefixed `sourcing_` so this can live in its own Turso database
// OR share the main EternoLux DB without colliding with existing tables.

import { sql, relations } from "drizzle-orm";
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const ts = (name: string) =>
  integer(name, { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date());

// --- Platforms (TikTok, eBay, Walmart, Amazon, …) — fee lives here, once ---
export const platforms = sqliteTable("sourcing_platforms", {
  id: id(),
  name: text("name").notNull(),
  feePct: real("fee_pct").notNull().default(0),   // e.g. 13.25
  feeFlat: real("fee_flat").notNull().default(0), // e.g. 0.40
  createdAt: ts("created_at"),
});

// --- Products (the revenue-agnostic item) ---
export const products = sqliteTable("sourcing_products", {
  id: id(),
  name: text("name").notNull(),
  brand: text("brand"),
  category: text("category"),
  status: text("status").notNull().default("Active"), // Active | Testing | Discontinued
  consent: integer("consent", { mode: "boolean" }).notNull().default(false), // Lattafa flag
  notes: text("notes"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

// --- Suppliers (cost side): a product can have many, each with date + price ---
export const suppliers = sqliteTable("sourcing_suppliers", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  contact: text("contact"),
  sourcedDate: text("sourced_date"),                 // ISO 'YYYY-MM-DD'
  buyPrice: real("buy_price").notNull().default(0),
  inboundShipping: real("inbound_shipping").notNull().default(0),
  units: integer("units").notNull().default(0),
  createdAt: ts("created_at"),
});

// --- Listings (revenue side): a product listed on a platform at a price ---
export const listings = sqliteTable("sourcing_listings", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  platformId: text("platform_id").notNull().references(() => platforms.id, { onDelete: "cascade" }),
  sellPrice: real("sell_price").notNull().default(0),
  createdAt: ts("created_at"),
});

// --- Settings: single row (id = 1) holds the benefit target ---
export const settings = sqliteTable("sourcing_settings", {
  id: integer("id").primaryKey().default(1),
  targetPct: real("target_pct").notNull().default(10),
  targetBasis: text("target_basis").notNull().default("price"), // 'price' | 'cost'
});

// --- Relations (for db.query.* nested reads) ---
export const productRelations = relations(products, ({ many }) => ({
  suppliers: many(suppliers),
  listings: many(listings),
  inventory: many(inventoryMovements),
  demand: many(demandRecords),
}));
export const supplierRelations = relations(suppliers, ({ one }) => ({
  product: one(products, { fields: [suppliers.productId], references: [products.id] }),
}));
export const listingRelations = relations(listings, ({ one }) => ({
  product: one(products, { fields: [listings.productId], references: [products.id] }),
  platform: one(platforms, { fields: [listings.platformId], references: [platforms.id] }),
}));
export const platformRelations = relations(platforms, ({ many }) => ({
  listings: many(listings),
}));

// --- Inventory movements (actual stock events) ---
// Each row = one event. On-hand = SUM(quantity) per product.
export const inventoryMovements = sqliteTable("sourcing_inventory_movements", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // 'receive' | 'sell' | 'adjust' | 'return' | 'loss'
  quantity: integer("quantity").notNull(),   // positive = stock in, negative = stock out
  note: text("note"),
  reference: text("reference"),             // proforma id, order #, etc.
  createdAt: ts("created_at"),
});

// --- Proforma invoices (purchase orders sent to suppliers) ---
export const proformas = sqliteTable("sourcing_proformas", {
  id: id(),
  supplierName: text("supplier_name").notNull(),
  status: text("status").notNull().default("draft"), // draft|sent|confirmed|received|cancelled
  expectedDate: text("expected_date"),               // ISO YYYY-MM-DD
  currency: text("currency").notNull().default("USD"),
  notes: text("notes"),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

export const proformaItems = sqliteTable("sourcing_proforma_items", {
  id: id(),
  proformaId: text("proforma_id").notNull().references(() => proformas.id, { onDelete: "cascade" }),
  productId: text("product_id").references(() => products.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(), // denormalised — survives product deletion
  quantity: integer("quantity").notNull().default(0),
  unitPrice: real("unit_price").notNull().default(0),
  createdAt: ts("created_at"),
});

// --- Demand / sales records ---
export const demandRecords = sqliteTable("sourcing_demand", {
  id: id(),
  productId: text("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  platformId: text("platform_id").references(() => platforms.id, { onDelete: "set null" }),
  periodStart: text("period_start").notNull(), // ISO YYYY-MM-DD
  periodEnd: text("period_end").notNull(),
  unitsSold: integer("units_sold").notNull().default(0),
  revenue: real("revenue").notNull().default(0),
  notes: text("notes"),
  createdAt: ts("created_at"),
});

// --- New relations ---
export const inventoryRelations = relations(inventoryMovements, ({ one }) => ({
  product: one(products, { fields: [inventoryMovements.productId], references: [products.id] }),
}));
export const proformaRelations = relations(proformas, ({ many }) => ({
  items: many(proformaItems),
}));
export const proformaItemRelations = relations(proformaItems, ({ one }) => ({
  proforma: one(proformas, { fields: [proformaItems.proformaId], references: [proformas.id] }),
  product:  one(products,  { fields: [proformaItems.productId],  references: [products.id] }),
}));
export const demandRelations = relations(demandRecords, ({ one }) => ({
  product:  one(products,  { fields: [demandRecords.productId],  references: [products.id] }),
  platform: one(platforms, { fields: [demandRecords.platformId], references: [platforms.id] }),
}));


export type Product  = typeof products.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;
export type Listing  = typeof listings.$inferSelect;
export type Platform = typeof platforms.$inferSelect;
export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type Proforma     = typeof proformas.$inferSelect;
export type ProformaItem = typeof proformaItems.$inferSelect;
export type DemandRecord = typeof demandRecords.$inferSelect;
