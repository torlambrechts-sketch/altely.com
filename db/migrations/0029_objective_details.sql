ALTER TABLE `key_results` ADD `due_on` text;--> statement-breakpoint
ALTER TABLE `key_results` ADD `cadence` text DEFAULT 'weekly' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `co_owner_ids` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `tags` text DEFAULT '[]' NOT NULL;