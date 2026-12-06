CREATE TABLE `allocations` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`workspace_id` text NOT NULL,
	`person_id` text,
	`role` text DEFAULT '' NOT NULL,
	`pct` integer NOT NULL,
	`from` text NOT NULL,
	`to` text NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `data_sources` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'connected' NOT NULL,
	`sync` text DEFAULT '' NOT NULL,
	`last_sync` text DEFAULT '' NOT NULL,
	`error` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `people` ADD `project_capacity` integer DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `type` text DEFAULT 'project' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `stage` text DEFAULT 'in_delivery' NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `rank` integer DEFAULT 99 NOT NULL;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `parent_id` text;--> statement-breakpoint
ALTER TABLE `workspaces` ADD `initiative_id` text;