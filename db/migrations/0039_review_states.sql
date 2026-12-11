ALTER TABLE `published_reviews` ADD `state` text DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE `published_reviews` ADD `scheduled_on` text;--> statement-breakpoint
ALTER TABLE `published_reviews` ADD `items` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `published_reviews` ADD `scribe_id` text REFERENCES people(id);