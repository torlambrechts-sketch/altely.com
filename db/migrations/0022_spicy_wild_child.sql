CREATE TABLE `backlog_items` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`unit_id` text NOT NULL,
	`name` text NOT NULL,
	`owner_id` text,
	`key_result_id` text,
	`lane` text DEFAULT 'later' NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`key_result_id`) REFERENCES `key_results`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `backlog_unit` ON `backlog_items` (`unit_id`);--> statement-breakpoint
CREATE TABLE `commitments` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`unit_id` text NOT NULL,
	`owner_id` text,
	`name` text NOT NULL,
	`week` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`key_result_id` text,
	`note` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`key_result_id`) REFERENCES `key_results`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `commit_unit_week` ON `commitments` (`unit_id`,`week`);--> statement-breakpoint
CREATE TABLE `standups` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`unit_id` text NOT NULL,
	`person_id` text,
	`day` text NOT NULL,
	`done` text DEFAULT '' NOT NULL,
	`next` text DEFAULT '' NOT NULL,
	`blocked` text DEFAULT '' NOT NULL,
	`key_result_id` text,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`key_result_id`) REFERENCES `key_results`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `standup_unit_day` ON `standups` (`unit_id`,`day`);--> statement-breakpoint
CREATE TABLE `team_charters` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`unit_id` text NOT NULL,
	`purpose` text DEFAULT '' NOT NULL,
	`norms` text DEFAULT '[]' NOT NULL,
	`decisions` text DEFAULT '[]' NOT NULL,
	`rituals` text DEFAULT '[]' NOT NULL,
	`signed_by` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `charter_unit` ON `team_charters` (`unit_id`);--> statement-breakpoint
ALTER TABLE `units` ADD `team_kind` text DEFAULT 'static' NOT NULL;--> statement-breakpoint
ALTER TABLE `units` ADD `sponsor_id` text;--> statement-breakpoint
ALTER TABLE `units` ADD `starts_on` text;--> statement-breakpoint
ALTER TABLE `units` ADD `ends_on` text;--> statement-breakpoint
ALTER TABLE `units` ADD `stage` text;--> statement-breakpoint
ALTER TABLE `units` ADD `mission` text DEFAULT '' NOT NULL;