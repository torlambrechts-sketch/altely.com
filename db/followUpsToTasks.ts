// The task migration (F19, AC67, AC88): Follow-up actions become tasks and asks become help requests, keeping their ids.
// Migration 0046 runs the same statements once; the demo seed runs them after it writes its follow-ups. Asks stay in follow_ups until slice 62 refreshes and drops them.
export const FOLLOW_UPS_TO_TASKS = [
  "INSERT OR IGNORE INTO `tasks` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `title`, `owner_id`, `due_on`, `status`, `sort`) " +
    "SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `key_result_id`, `text`, `owner_id`, `due_on`, CASE `status` WHEN 'done' THEN 'done' ELSE 'todo' END, 0 FROM `follow_ups` WHERE `kind` = 'action'",
  "INSERT OR IGNORE INTO `help_requests` (`id`, `org_id`, `created_at`, `created_by`, `updated_at`, `from_person_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason`) " +
    "SELECT `id`, `org_id`, `created_at`, `created_by`, `updated_at`, `owner_id`, `to_unit_id`, `key_result_id`, `text`, `due_on`, `status`, `decline_reason` FROM `follow_ups` WHERE `kind` = 'ask' AND `to_unit_id` IS NOT NULL",
  // Actions now live only as tasks.
  "DELETE FROM `follow_ups` WHERE `kind` = 'action'",
];
