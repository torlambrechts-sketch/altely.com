CREATE TABLE `pillars` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`title` text NOT NULL,
	`owner_id` text,
	`tone` integer DEFAULT 1 NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `pillars_org` ON `pillars` (`org_id`);--> statement-breakpoint
CREATE TABLE `strategies` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`purpose` text DEFAULT '' NOT NULL,
	`ambition` text DEFAULT '' NOT NULL,
	`horizon` text DEFAULT '' NOT NULL,
	`horizon_start` text,
	`horizon_end` text,
	`period_label` text DEFAULT '' NOT NULL,
	`period_start` text,
	`period_weeks` integer DEFAULT 13 NOT NULL,
	`next_review` text DEFAULT '' NOT NULL,
	`next_review_on` text,
	`owner_id` text,
	`owner_note` text DEFAULT '' NOT NULL,
	`published_on` text,
	`how_we_work` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `strategies_org` ON `strategies` (`org_id`);--> statement-breakpoint
ALTER TABLE `objectives` ADD `pillar_id` text REFERENCES pillars(id);