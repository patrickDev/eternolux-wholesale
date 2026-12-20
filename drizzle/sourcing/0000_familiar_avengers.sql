CREATE TABLE `sourcing_demand` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`platform_id` text,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`units_sold` integer DEFAULT 0 NOT NULL,
	`revenue` real DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `sourcing_products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`platform_id`) REFERENCES `sourcing_platforms`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `sourcing_inventory_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`type` text NOT NULL,
	`quantity` integer NOT NULL,
	`note` text,
	`reference` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `sourcing_products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sourcing_listings` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`platform_id` text NOT NULL,
	`sell_price` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `sourcing_products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`platform_id`) REFERENCES `sourcing_platforms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sourcing_platforms` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`fee_pct` real DEFAULT 0 NOT NULL,
	`fee_flat` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sourcing_products` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`brand` text,
	`category` text,
	`status` text DEFAULT 'Active' NOT NULL,
	`consent` integer DEFAULT false NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sourcing_proforma_items` (
	`id` text PRIMARY KEY NOT NULL,
	`proforma_id` text NOT NULL,
	`product_id` text,
	`product_name` text NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`unit_price` real DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`proforma_id`) REFERENCES `sourcing_proformas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `sourcing_products`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `sourcing_proformas` (
	`id` text PRIMARY KEY NOT NULL,
	`supplier_name` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`expected_date` text,
	`currency` text DEFAULT 'USD' NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sourcing_settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`target_pct` real DEFAULT 10 NOT NULL,
	`target_basis` text DEFAULT 'price' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sourcing_suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`name` text NOT NULL,
	`contact` text,
	`sourced_date` text,
	`buy_price` real DEFAULT 0 NOT NULL,
	`inbound_shipping` real DEFAULT 0 NOT NULL,
	`units` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `sourcing_products`(`id`) ON UPDATE no action ON DELETE cascade
);
