ALTER TABLE `objectives` ADD `approval` text DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `review_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `objectives` SET `approval` = 'draft' WHERE `period_id` IN (SELECT `id` FROM `periods` WHERE `state` = 'next');
