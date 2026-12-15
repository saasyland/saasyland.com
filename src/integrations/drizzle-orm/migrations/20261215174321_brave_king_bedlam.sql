CREATE TABLE `license_order_email` (
	`lease_expires_at` integer,
	`message` text,
	`polar_order_id` text(64) NOT NULL,
	`purpose` text NOT NULL,
	`sent_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	PRIMARY KEY(`polar_order_id`, `purpose`)
);
