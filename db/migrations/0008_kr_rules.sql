ALTER TABLE `key_results` ADD `direction` text DEFAULT 'increase' NOT NULL;--> statement-breakpoint
ALTER TABLE `key_results` ADD `weight` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `kind` text DEFAULT 'committed' NOT NULL;--> statement-breakpoint
UPDATE `key_results` SET `direction` = 'decrease' WHERE `target` < `start_value`;
