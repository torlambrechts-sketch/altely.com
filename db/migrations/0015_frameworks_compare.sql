ALTER TABLE `framework_packs` ADD `hide` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `grouping` text DEFAULT 'pillar' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `cadence` text DEFAULT 'Monthly' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `rhythm` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `extras` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `best_for` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `foundation` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `after_apply` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `summary` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `framework_packs` ADD `unique_points` text DEFAULT '[]' NOT NULL;