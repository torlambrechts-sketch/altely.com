ALTER TABLE `session_timers` ADD `facilitator_id` text REFERENCES people(id);--> statement-breakpoint
ALTER TABLE `session_timers` ADD `scribe_id` text REFERENCES people(id);--> statement-breakpoint
ALTER TABLE `session_timers` ADD `notes` text DEFAULT '' NOT NULL;