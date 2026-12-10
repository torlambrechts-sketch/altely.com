CREATE TABLE `periods` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`label` text NOT NULL,
	`start_on` text NOT NULL,
	`weeks` integer DEFAULT 13 NOT NULL,
	`state` text NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `periods_org` ON `periods` (`org_id`);--> statement-breakpoint
ALTER TABLE `objectives` ADD `period_id` text REFERENCES periods(id) ON DELETE cascade;--> statement-breakpoint
CREATE INDEX `objectives_period` ON `objectives` (`period_id`);--> statement-breakpoint
-- Backfill: each org's current period comes from its strategy (or starts this Monday); existing objectives join it.
INSERT INTO `periods` (`id`, `org_id`, `label`, `start_on`, `weeks`, `state`)
  SELECT lower(hex(randomblob(16))), `org_id`, CASE WHEN `period_label` = '' THEN 'Current period' ELSE `period_label` END, COALESCE(`period_start`, date('now', 'weekday 0', '-6 days')), `period_weeks`, 'current' FROM `strategies`;--> statement-breakpoint
INSERT INTO `periods` (`id`, `org_id`, `label`, `start_on`, `weeks`, `state`)
  SELECT lower(hex(randomblob(16))), `org_id`, 'Current period', date('now', 'weekday 0', '-6 days'), 13, 'current' FROM (SELECT DISTINCT `org_id` FROM `objectives` WHERE `org_id` NOT IN (SELECT `org_id` FROM `periods`));--> statement-breakpoint
UPDATE `objectives` SET `period_id` = (SELECT `id` FROM `periods` WHERE `periods`.`org_id` = `objectives`.`org_id` AND `state` = 'current');--> statement-breakpoint
ALTER TABLE `strategies` DROP COLUMN `period_label`;--> statement-breakpoint
ALTER TABLE `strategies` DROP COLUMN `period_start`;--> statement-breakpoint
ALTER TABLE `strategies` DROP COLUMN `period_weeks`;