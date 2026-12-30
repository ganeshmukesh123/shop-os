ALTER TABLE `owner_recovery` ADD `failed_attempts` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `owner_recovery` ADD `locked_until` integer;