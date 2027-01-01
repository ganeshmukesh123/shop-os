PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_exception_event` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`kind` text NOT NULL,
	`subject_type` text NOT NULL,
	`subject_ids` text NOT NULL,
	`detail` text,
	`status` text DEFAULT 'open' NOT NULL,
	`resolved_at` integer,
	`resolution_note` text,
	FOREIGN KEY (`business_id`,`kind`) REFERENCES `exception_kind`(`business_id`,`code`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "exception_event_subject_type" CHECK("__new_exception_event"."subject_type" in ('item_variant','device')),
	CONSTRAINT "exception_event_subject_ids_array" CHECK(json_valid("__new_exception_event"."subject_ids") and json_type("__new_exception_event"."subject_ids") = 'array'),
	CONSTRAINT "exception_event_detail_len" CHECK("__new_exception_event"."detail" is null or length("__new_exception_event"."detail") <= 200),
	CONSTRAINT "exception_event_status_shape" CHECK(("__new_exception_event"."status" = 'open' and "__new_exception_event"."resolved_at" is null) or ("__new_exception_event"."status" = 'resolved' and "__new_exception_event"."resolved_at" is not null)),
	CONSTRAINT "exception_event_note_len" CHECK("__new_exception_event"."resolution_note" is null or length("__new_exception_event"."resolution_note") <= 200)
);
--> statement-breakpoint
INSERT INTO `__new_exception_event`("id", "business_id", "shop_id", "created_at", "updated_at", "kind", "subject_type", "subject_ids", "detail", "status", "resolved_at", "resolution_note") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "kind", "subject_type", "subject_ids", "detail", "status", "resolved_at", "resolution_note" FROM `exception_event`;--> statement-breakpoint
DROP TABLE `exception_event`;--> statement-breakpoint
ALTER TABLE `__new_exception_event` RENAME TO `exception_event`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `exception_event_status_idx` ON `exception_event` (`status`);
--> statement-breakpoint
CREATE TRIGGER exception_event_open_to_resolved BEFORE UPDATE ON exception_event
WHEN NOT (
  OLD.status = 'open' AND NEW.status = 'resolved'
  AND NEW.id = OLD.id AND NEW.business_id = OLD.business_id AND NEW.shop_id = OLD.shop_id
  AND NEW.created_at = OLD.created_at AND NEW.kind = OLD.kind
  AND NEW.subject_type = OLD.subject_type AND NEW.subject_ids = OLD.subject_ids
  AND NEW.detail IS OLD.detail
)
BEGIN SELECT RAISE(ABORT, 'exception_event: status goes from open to resolved only'); END;