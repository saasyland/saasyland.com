CREATE TABLE `audit_log` (
	`action` text NOT NULL,
	`actor_id` text NOT NULL,
	`ban_expires_at` integer,
	`ban_reason` text(255),
	`country` text(2),
	`id` text PRIMARY KEY NOT NULL,
	`role` text,
	`target_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `audit_log_created_at_idx` ON `audit_log` (`created_at`);