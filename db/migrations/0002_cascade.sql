CREATE TABLE `check_ins` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`author_id` text,
	`status` text NOT NULL,
	`value` real,
	`confidence` integer,
	`note` text DEFAULT '' NOT NULL,
	`next` text DEFAULT '' NOT NULL,
	`week` text NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `ck_target` ON `check_ins` (`target_type`,`target_id`);--> statement-breakpoint
CREATE TABLE `kpis` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`name` text NOT NULL,
	`unit_label` text DEFAULT '' NOT NULL,
	`baseline` real DEFAULT 0 NOT NULL,
	`value` real DEFAULT 0 NOT NULL,
	`target` real DEFAULT 0 NOT NULL,
	`direction` text DEFAULT 'up' NOT NULL,
	`band` real DEFAULT 0 NOT NULL,
	`objective_id` text,
	`owner_id` text,
	`frequency` text DEFAULT '' NOT NULL,
	`history` text DEFAULT '[]' NOT NULL,
	`source` text DEFAULT '{}' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`objective_id`) REFERENCES `objectives`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null
);
