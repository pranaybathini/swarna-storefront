CREATE TABLE `categories` (
	`id` varchar(64) NOT NULL,
	`slug` varchar(64) NOT NULL,
	`name` varchar(80) NOT NULL,
	`title` varchar(80) NOT NULL,
	`blurb` varchar(255) NOT NULL,
	`hsn` varchar(8) NOT NULL,
	`sort_order` int NOT NULL,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `collections` (
	`id` varchar(64) NOT NULL,
	`slug` varchar(64) NOT NULL,
	`name` varchar(80) NOT NULL,
	`blurb` varchar(255) NOT NULL,
	CONSTRAINT `collections_id` PRIMARY KEY(`id`),
	CONSTRAINT `collections_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `product_collections` (
	`product_id` varchar(64) NOT NULL,
	`collection_id` varchar(64) NOT NULL,
	`position` int NOT NULL,
	CONSTRAINT `product_collections_product_id_collection_id_pk` PRIMARY KEY(`product_id`,`collection_id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` varchar(64) NOT NULL,
	`slug` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`tagline` varchar(255) NOT NULL,
	`story` text NOT NULL,
	`craft` text,
	`category_id` varchar(64) NOT NULL,
	`gender` varchar(16) NOT NULL,
	`occasions` json NOT NULL,
	`making` json NOT NULL,
	`other_charges_paise` bigint NOT NULL,
	`model` json NOT NULL,
	`popularity` int NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`active` boolean NOT NULL,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `rate_boards` (
	`id` varchar(64) NOT NULL,
	`at` datetime(3) NOT NULL,
	`source` varchar(16) NOT NULL,
	`board` json NOT NULL,
	CONSTRAINT `rate_boards_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`k` varchar(64) NOT NULL,
	`v` json NOT NULL,
	CONSTRAINT `settings_k` PRIMARY KEY(`k`)
);
--> statement-breakpoint
CREATE TABLE `variants` (
	`id` varchar(64) NOT NULL,
	`product_id` varchar(64) NOT NULL,
	`position` int NOT NULL,
	`sku` varchar(64) NOT NULL,
	`purity` varchar(8) NOT NULL,
	`colour` varchar(8),
	`size` varchar(16),
	`gross_mg` int NOT NULL,
	`net_mg` int NOT NULL,
	`stones` json NOT NULL,
	`stock` int NOT NULL,
	`made_to_order` boolean NOT NULL,
	`huid` varchar(6),
	CONSTRAINT `variants_id` PRIMARY KEY(`id`),
	CONSTRAINT `variants_sku_unique` UNIQUE(`sku`)
);
--> statement-breakpoint
ALTER TABLE `product_collections` ADD CONSTRAINT `product_collections_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_collections` ADD CONSTRAINT `product_collections_collection_id_collections_id_fk` FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `variants` ADD CONSTRAINT `variants_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `products_category_idx` ON `products` (`category_id`);--> statement-breakpoint
CREATE INDEX `rate_boards_at_idx` ON `rate_boards` (`at`);--> statement-breakpoint
CREATE INDEX `variants_product_idx` ON `variants` (`product_id`);