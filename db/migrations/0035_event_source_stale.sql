ALTER TABLE `events` ADD `source` text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE `kr_sources` ADD `last_ok_at` integer;