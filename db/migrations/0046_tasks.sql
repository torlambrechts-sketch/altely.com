CREATE TABLE `help_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`from_person_id` text,
	`to_person_id` text,
	`to_unit_id` text,
	`key_result_id` text,
	`initiative_id` text,
	`task_id` text,
	`text` text NOT NULL,
	`due_on` text,
	`status` text DEFAULT 'open' NOT NULL,
	`accepted_by_id` text,
	`decline_reason` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`from_person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`to_person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`to_unit_id`) REFERENCES `units`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`key_result_id`) REFERENCES `key_results`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`initiative_id`) REFERENCES `initiatives`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`accepted_by_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "help_requests_one_to" CHECK(("help_requests"."to_person_id" IS NULL) <> ("help_requests"."to_unit_id" IS NULL)),
	CONSTRAINT "help_requests_one_about" CHECK((("help_requests"."key_result_id" IS NOT NULL) + ("help_requests"."initiative_id" IS NOT NULL) + ("help_requests"."task_id" IS NOT NULL)) = 1)
);
--> statement-breakpoint
CREATE INDEX `help_requests_to_unit` ON `help_requests` (`org_id`,`to_unit_id`);--> statement-breakpoint
CREATE INDEX `help_requests_to_person` ON `help_requests` (`org_id`,`to_person_id`);--> statement-breakpoint
CREATE TABLE `task_collaborators` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`task_id` text NOT NULL,
	`person_id` text NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `task_collaborators_pair` ON `task_collaborators` (`task_id`,`person_id`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`org_id` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`created_by` text,
	`updated_at` integer DEFAULT (unixepoch('subsec') * 1000) NOT NULL,
	`initiative_id` text,
	`key_result_id` text,
	`title` text NOT NULL,
	`owner_id` text,
	`due_on` text,
	`status` text DEFAULT 'todo' NOT NULL,
	`blocked_reason` text DEFAULT '' NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`org_id`) REFERENCES `orgs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`initiative_id`) REFERENCES `initiatives`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`key_result_id`) REFERENCES `key_results`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`) REFERENCES `people`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "tasks_one_parent" CHECK(("tasks"."initiative_id" IS NULL) <> ("tasks"."key_result_id" IS NULL))
);
--> statement-breakpoint
CREATE INDEX `tasks_initiative` ON `tasks` (`org_id`,`initiative_id`);--> statement-breakpoint
CREATE INDEX `tasks_kr` ON `tasks` (`org_id`,`key_result_id`);--> statement-breakpoint
ALTER TABLE `initiatives` DROP COLUMN `tasks_open`;--> statement-breakpoint
ALTER TABLE `initiatives` DROP COLUMN `tasks_done`;--> statement-breakpoint
ALTER TABLE `initiatives` DROP COLUMN `tasks_blocked`;--> statement-breakpoint
-- AC67: each Follow-up action becomes a task on the same key result (same owner, due date; open → To do, done → Done). Same id, so a re-run copies only new rows.
INSERT OR IGNORE INTO `tasks` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `title`, `owner_id`, `due_on`, `status`, `sort`)
SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `text`, `owner_id`, `due_on`, CASE `status` WHEN 'done' THEN 'done' ELSE 'todo' END, 0
FROM `follow_ups` WHERE `kind` = 'action';
--> statement-breakpoint
-- AC88: each ask becomes a help request about the same key result, from the same person to the same team, with the same due date, status and decline reason.
INSERT OR IGNORE INTO `help_requests` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `from_person_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason`)
SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `owner_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason`
FROM `follow_ups` WHERE `kind` = 'ask' AND `to_unit_id` IS NOT NULL;
--> statement-breakpoint
-- Actions now live only as tasks; asks stay in follow_ups until help requests (slice 62) refresh and replace them.
DELETE FROM `follow_ups` WHERE `kind` = 'action';
