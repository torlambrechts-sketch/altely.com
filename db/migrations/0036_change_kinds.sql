ALTER TABLE `change_requests` ADD `kind` text DEFAULT 'target' NOT NULL;--> statement-breakpoint
ALTER TABLE `change_requests` ADD `before_text` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `change_requests` ADD `after_text` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `approved_by` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `objectives` ADD `review_due` text;