ALTER TABLE `key_results` ADD `score` real;--> statement-breakpoint
ALTER TABLE `key_results` ADD `score_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `decision` text;--> statement-breakpoint
ALTER TABLE `objectives` ADD `learning` text DEFAULT '' NOT NULL;