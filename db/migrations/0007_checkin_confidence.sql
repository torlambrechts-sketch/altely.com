ALTER TABLE `check_ins` ADD `confidence` integer;--> statement-breakpoint
ALTER TABLE `check_ins` ADD `skipped` integer DEFAULT false NOT NULL;