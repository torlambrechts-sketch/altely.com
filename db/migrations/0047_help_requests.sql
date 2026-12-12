-- Help requests replace Follow-up asks (F19, slice 62). Refresh each ask's copy (same id) so changes since slice 61 carry over, then drop follow_ups.
INSERT OR REPLACE INTO `help_requests` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `from_person_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason`)
SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `owner_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason`
FROM `follow_ups` WHERE `kind` = 'ask' AND `to_unit_id` IS NOT NULL;
--> statement-breakpoint
-- Any action added since the task migration becomes a task too.
INSERT OR IGNORE INTO `tasks` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `title`, `owner_id`, `due_on`, `status`, `sort`)
SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `text`, `owner_id`, `due_on`, CASE `status` WHEN 'done' THEN 'done' ELSE 'todo' END, 0
FROM `follow_ups` WHERE `kind` = 'action';
--> statement-breakpoint
DROP TABLE `follow_ups`;--> statement-breakpoint
ALTER TABLE `help_requests` ADD `reminded_at` integer;
