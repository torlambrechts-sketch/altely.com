ALTER TABLE `meeting_templates` ADD `note_headings` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `meetings` ADD `note_sections` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `meetings` ADD `note_status` text;--> statement-breakpoint
ALTER TABLE `meetings` ADD `note_by` text;--> statement-breakpoint
ALTER TABLE `meetings` ADD `marks` text DEFAULT '[]' NOT NULL;