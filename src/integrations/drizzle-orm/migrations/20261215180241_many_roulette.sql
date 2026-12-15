CREATE INDEX `newsletter_subscriber_created_at_idx` ON `newsletter_subscriber` (`created_at`);--> statement-breakpoint
CREATE INDEX `order_placed_at_idx` ON `order` (`placed_at`,`id`);