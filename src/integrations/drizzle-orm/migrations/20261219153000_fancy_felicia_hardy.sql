CREATE INDEX `invitation_accepted_by_idx` ON `invitation` (`accepted_by`);--> statement-breakpoint
CREATE INDEX `invitation_invited_by_idx` ON `invitation` (`invited_by`);--> statement-breakpoint
CREATE INDEX `invitation_revoked_by_idx` ON `invitation` (`revoked_by`);--> statement-breakpoint
CREATE INDEX `lesson_video_id_idx` ON `lesson` (`video_id`);--> statement-breakpoint
CREATE INDEX `lesson_progress_lesson_id_idx` ON `lesson_progress` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `revoked_license_order_user_id_idx` ON `revoked_license_order` (`user_id`);--> statement-breakpoint
CREATE INDEX `withdrawal_license_id_idx` ON `withdrawal` (`license_id`);