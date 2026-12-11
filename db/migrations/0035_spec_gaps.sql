ALTER TABLE `events` ADD `source` text DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE `kr_sources` ADD `last_ok_at` integer;--> statement-breakpoint
ALTER TABLE `objectives` ADD `retro_worked` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `retro_not_worked` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `template_id` text;