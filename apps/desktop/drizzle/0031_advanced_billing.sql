CREATE TABLE `credit_note` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`credit_note_no` text NOT NULL,
	`number_series_id` text NOT NULL,
	`seq` integer NOT NULL,
	`return_id` text NOT NULL,
	`party_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`business_date` text NOT NULL,
	`issued_at` integer NOT NULL,
	`user_id` text,
	`device_id` text NOT NULL,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`return_id`) REFERENCES `sales_return`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "credit_note_no_len" CHECK(length("credit_note"."credit_note_no") between 1 and 16),
	CONSTRAINT "credit_note_amount_pos" CHECK("credit_note"."amount_paise" > 0),
	CONSTRAINT "credit_note_date_fmt" CHECK("credit_note"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `credit_note_no_uq` ON `credit_note` (`shop_id`,`credit_note_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `credit_note_return_uq` ON `credit_note` (`return_id`);--> statement-breakpoint
CREATE TABLE `held_bill` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`counter_code` text NOT NULL,
	`label` text,
	`payload` text NOT NULL,
	`held_at` integer NOT NULL,
	CONSTRAINT "held_bill_label_len" CHECK("held_bill"."label" is null or length("held_bill"."label") <= 40)
);
--> statement-breakpoint
CREATE INDEX `held_bill_counter_idx` ON `held_bill` (`counter_code`);--> statement-breakpoint
CREATE TABLE `quotation` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`quotation_no` text NOT NULL,
	`number_series_id` text NOT NULL,
	`seq` integer NOT NULL,
	`version_no` integer DEFAULT 1 NOT NULL,
	`previous_version_id` text,
	`party_id` text,
	`customer_name` text,
	`price_tier_id` text,
	`valid_until` text NOT NULL,
	`subtotal_paise` integer NOT NULL,
	`bill_discount_paise` integer DEFAULT 0 NOT NULL,
	`round_off_paise` integer DEFAULT 0 NOT NULL,
	`total_paise` integer NOT NULL,
	`business_date` text NOT NULL,
	`quoted_at` integer NOT NULL,
	`user_id` text,
	`device_id` text NOT NULL,
	`client_quote_id` text,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`price_tier_id`) REFERENCES `price_tier`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotation_no_len" CHECK(length("quotation"."quotation_no") between 1 and 16),
	CONSTRAINT "quotation_ver_pos" CHECK("quotation"."version_no" >= 1),
	CONSTRAINT "quotation_valid_date_fmt" CHECK("quotation"."valid_until" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "quotation_date_fmt" CHECK("quotation"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_no_ver_uq` ON `quotation` (`shop_id`,`quotation_no`,`version_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `quotation_client_id_uq` ON `quotation` (`shop_id`,`client_quote_id`);--> statement-breakpoint
CREATE INDEX `quotation_prev_idx` ON `quotation` (`previous_version_id`);--> statement-breakpoint
CREATE TABLE `quotation_line` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`quotation_id` text NOT NULL,
	`line_no` integer NOT NULL,
	`variant_id` text NOT NULL,
	`item_name_snapshot` text NOT NULL,
	`unit_snapshot` text NOT NULL,
	`qty_base_milli` integer NOT NULL,
	`entered_uom` text,
	`qty_entered_milli` integer,
	`unit_price_paise` integer NOT NULL,
	`line_discount_paise` integer DEFAULT 0 NOT NULL,
	`amount_paise` integer NOT NULL,
	FOREIGN KEY (`quotation_id`) REFERENCES `quotation`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `item_variant`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "quotation_line_qty_pos" CHECK("quotation_line"."qty_base_milli" > 0),
	CONSTRAINT "quotation_line_price_nonneg" CHECK("quotation_line"."unit_price_paise" >= 0),
	CONSTRAINT "quotation_line_disc_nonneg" CHECK("quotation_line"."line_discount_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `quotation_line_quote_idx` ON `quotation_line` (`quotation_id`);--> statement-breakpoint
CREATE TABLE `sales_return` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`return_no` text NOT NULL,
	`number_series_id` text NOT NULL,
	`seq` integer NOT NULL,
	`client_return_id` text NOT NULL,
	`bill_id` text,
	`party_id` text,
	`approval_id` text,
	`refund_mode` text NOT NULL,
	`refund_total_paise` integer NOT NULL,
	`reason` text NOT NULL,
	`business_date` text NOT NULL,
	`returned_at` integer NOT NULL,
	`user_id` text,
	`device_id` text NOT NULL,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`bill_id`) REFERENCES `bill`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_return_no_len" CHECK(length("sales_return"."return_no") between 1 and 16),
	CONSTRAINT "sales_return_bill_or_approval" CHECK("sales_return"."bill_id" is not null or "sales_return"."approval_id" is not null),
	CONSTRAINT "sales_return_refund_mode" CHECK("sales_return"."refund_mode" in ('cash','upi','credit_note')),
	CONSTRAINT "sales_return_total_nonneg" CHECK("sales_return"."refund_total_paise" >= 0),
	CONSTRAINT "sales_return_reason_len" CHECK(length(trim("sales_return"."reason")) between 1 and 200),
	CONSTRAINT "sales_return_date_fmt" CHECK("sales_return"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sales_return_no_uq` ON `sales_return` (`shop_id`,`return_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_return_client_id_uq` ON `sales_return` (`shop_id`,`client_return_id`);--> statement-breakpoint
CREATE INDEX `sales_return_bill_idx` ON `sales_return` (`bill_id`);--> statement-breakpoint
CREATE TABLE `sales_return_line` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`return_id` text NOT NULL,
	`bill_line_id` text,
	`variant_id` text NOT NULL,
	`qty_base_milli` integer NOT NULL,
	`refund_paise` integer NOT NULL,
	`to_location_id` text NOT NULL,
	`write_down_paise` integer,
	`approval_id` text,
	FOREIGN KEY (`return_id`) REFERENCES `sales_return`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`bill_line_id`) REFERENCES `bill_line`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `item_variant`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_location_id`) REFERENCES `location`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sales_return_line_qty_pos" CHECK("sales_return_line"."qty_base_milli" > 0),
	CONSTRAINT "sales_return_line_refund_nonneg" CHECK("sales_return_line"."refund_paise" >= 0)
);
--> statement-breakpoint
CREATE INDEX `sales_return_line_return_idx` ON `sales_return_line` (`return_id`);--> statement-breakpoint
CREATE INDEX `sales_return_line_bill_line_idx` ON `sales_return_line` (`bill_line_id`);--> statement-breakpoint
CREATE TABLE `tender_resolution` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`tender_id` text NOT NULL,
	`kind` text NOT NULL,
	`reference` text,
	`replacement_mode` text,
	`replacement_reference` text,
	`approval_id` text,
	`user_id` text,
	`resolved_at` integer NOT NULL,
	FOREIGN KEY (`tender_id`) REFERENCES `bill_tender`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "tender_resolution_kind" CHECK("tender_resolution"."kind" in ('confirmed','replaced')),
	CONSTRAINT "tender_resolution_confirmed_ref" CHECK("tender_resolution"."kind" <> 'confirmed' or ("tender_resolution"."reference" is not null and length(trim("tender_resolution"."reference")) between 1 and 40)),
	CONSTRAINT "tender_resolution_replaced_mode" CHECK("tender_resolution"."kind" <> 'replaced' or "tender_resolution"."replacement_mode" in ('cash','card','upi','credit'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tender_resolution_tender_uq` ON `tender_resolution` (`tender_id`);--> statement-breakpoint
CREATE TABLE `unmet_demand` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`text` text,
	`variant_id` text,
	`party_id` text,
	`counter_code` text NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`variant_id`) REFERENCES `item_variant`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "unmet_demand_text_or_variant" CHECK(("unmet_demand"."text" is not null and length(trim("unmet_demand"."text")) between 1 and 120) or "unmet_demand"."variant_id" is not null)
);
--> statement-breakpoint
CREATE INDEX `unmet_demand_recorded_idx` ON `unmet_demand` (`recorded_at`);--> statement-breakpoint
CREATE TABLE `upi_reference` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`reference` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_id` text NOT NULL,
	CONSTRAINT "upi_reference_len" CHECK(length(trim("upi_reference"."reference")) between 1 and 40),
	CONSTRAINT "upi_reference_source_kind" CHECK("upi_reference"."source_kind" in ('bill_tender','tender_resolution','replacement'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `upi_reference_business_ref_uq` ON `upi_reference` (`business_id`,`reference`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_bill_number_gap` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`number_series_id` text NOT NULL,
	`seq_from` integer NOT NULL,
	`seq_to` integer NOT NULL,
	`reason` text NOT NULL,
	`is_estimated` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bill_number_gap_range" CHECK("__new_bill_number_gap"."seq_from" >= 1 and "__new_bill_number_gap"."seq_to" >= "__new_bill_number_gap"."seq_from"),
	CONSTRAINT "bill_number_gap_reason" CHECK("__new_bill_number_gap"."reason" in ('lost_in_restore','device_crash')),
	CONSTRAINT "bill_number_gap_estimated_bool" CHECK("__new_bill_number_gap"."is_estimated" in (0, 1))
);
--> statement-breakpoint
INSERT INTO `__new_bill_number_gap`("id", "business_id", "shop_id", "created_at", "updated_at", "number_series_id", "seq_from", "seq_to", "reason", "is_estimated", "recorded_at") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "number_series_id", "seq_from", "seq_to", "reason", "is_estimated", "recorded_at" FROM `bill_number_gap`;--> statement-breakpoint
DROP TABLE `bill_number_gap`;--> statement-breakpoint
ALTER TABLE `__new_bill_number_gap` RENAME TO `bill_number_gap`;--> statement-breakpoint
CREATE INDEX `bill_number_gap_series_idx` ON `bill_number_gap` (`number_series_id`,`seq_from`);--> statement-breakpoint
CREATE TRIGGER bill_number_gap_no_update BEFORE UPDATE ON bill_number_gap
BEGIN SELECT RAISE(ABORT, 'bill_number_gap is append-only'); END;--> statement-breakpoint
CREATE TRIGGER bill_number_gap_no_delete BEFORE DELETE ON bill_number_gap
BEGIN SELECT RAISE(ABORT, 'bill_number_gap is append-only'); END;--> statement-breakpoint
CREATE TABLE `__new_location` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	CONSTRAINT "location_name_len" CHECK(length("__new_location"."name") between 1 and 80),
	CONSTRAINT "location_kind" CHECK("__new_location"."kind" in ('shop_floor', 'godown', 'tinted_returns', 'defective'))
);
--> statement-breakpoint
INSERT INTO `__new_location`("id", "business_id", "shop_id", "created_at", "updated_at", "name", "kind") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "name", "kind" FROM `location`;--> statement-breakpoint
DROP TABLE `location`;--> statement-breakpoint
ALTER TABLE `__new_location` RENAME TO `location`;--> statement-breakpoint
CREATE TABLE `__new_bill` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`user_id` text,
	`device_id` text NOT NULL,
	`counter_code` text NOT NULL,
	`bill_no` text NOT NULL,
	`financial_year` text NOT NULL,
	`number_series_id` text NOT NULL,
	`seq` integer NOT NULL,
	`billed_at` integer NOT NULL,
	`business_date` text NOT NULL,
	`party_id` text,
	`customer_name` text,
	`client_bill_id` text,
	`subtotal_paise` integer NOT NULL,
	`bill_discount_paise` integer NOT NULL,
	`round_off_paise` integer DEFAULT 0 NOT NULL,
	`total_paise` integer NOT NULL,
	`doc_title` text DEFAULT 'Estimate' NOT NULL,
	`time_zone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`status` text NOT NULL,
	`cancel_reason` text,
	`cancelled_at` integer,
	`version_no` integer DEFAULT 1 NOT NULL,
	`previous_version_id` text,
	`edit_reason` text,
	`price_tier_id` text,
	`place_of_supply_state` text DEFAULT '27' NOT NULL,
	`quotation_id` text,
	`cancel_approval_id` text,
	`hlc` text,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`price_tier_id`) REFERENCES `price_tier`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cancel_approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bill_no_len" CHECK(length("__new_bill"."bill_no") <= 16),
	CONSTRAINT "bill_version_rules" CHECK(("__new_bill"."version_no" = 1 and "__new_bill"."previous_version_id" is null) or ("__new_bill"."version_no" > 1 and "__new_bill"."previous_version_id" is not null and "__new_bill"."edit_reason" is not null and length(trim("__new_bill"."edit_reason")) between 1 and 200)),
	CONSTRAINT "bill_business_date_format" CHECK("__new_bill"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "bill_status" CHECK("__new_bill"."status" in ('posted','cancelled')),
	CONSTRAINT "bill_cancel_reason_required" CHECK("__new_bill"."status" <> 'cancelled' or ("__new_bill"."cancel_reason" is not null and length(trim("__new_bill"."cancel_reason")) > 0)),
	CONSTRAINT "bill_discount_range" CHECK("__new_bill"."bill_discount_paise" >= 0 and "__new_bill"."bill_discount_paise" <= "__new_bill"."subtotal_paise"),
	CONSTRAINT "bill_round_off_range" CHECK(abs("__new_bill"."round_off_paise") <= 50),
	CONSTRAINT "bill_total_eq" CHECK("__new_bill"."total_paise" = "__new_bill"."subtotal_paise" - "__new_bill"."bill_discount_paise" + "__new_bill"."round_off_paise"),
	CONSTRAINT "bill_doc_title_len" CHECK(length(trim("__new_bill"."doc_title")) between 1 and 30),
	CONSTRAINT "bill_time_zone_len" CHECK(length("__new_bill"."time_zone") between 1 and 64)
);
--> statement-breakpoint
INSERT INTO `__new_bill`("id", "business_id", "shop_id", "created_at", "updated_at", "user_id", "device_id", "counter_code", "bill_no", "financial_year", "number_series_id", "seq", "billed_at", "business_date", "party_id", "customer_name", "client_bill_id", "subtotal_paise", "bill_discount_paise", "round_off_paise", "total_paise", "doc_title", "time_zone", "status", "cancel_reason", "cancelled_at", "version_no", "previous_version_id", "edit_reason", "price_tier_id", "place_of_supply_state", "quotation_id", "cancel_approval_id", "hlc") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "user_id", "device_id", "counter_code", "bill_no", "financial_year", "number_series_id", "seq", "billed_at", "business_date", "party_id", "customer_name", "client_bill_id", "subtotal_paise", "bill_discount_paise", "round_off_paise", "total_paise", "doc_title", "time_zone", "status", "cancel_reason", "cancelled_at", 1, NULL, NULL, (SELECT id FROM price_tier WHERE business_id = bill.business_id AND code = 'retail' LIMIT 1), '27', NULL, NULL, NULL FROM `bill`;--> statement-breakpoint
DROP TABLE `bill`;--> statement-breakpoint
ALTER TABLE `__new_bill` RENAME TO `bill`;--> statement-breakpoint
CREATE UNIQUE INDEX `bill_no_uq` ON `bill` (`shop_id`,`bill_no`,`version_no`,`device_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `bill_counter_fy_seq_uq` ON `bill` (`counter_code`,`financial_year`,`seq`,`version_no`,`device_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `bill_client_bill_id_uq` ON `bill` (`shop_id`,`client_bill_id`);--> statement-breakpoint
CREATE INDEX `bill_business_date_idx` ON `bill` (`business_date`);--> statement-breakpoint
CREATE INDEX `bill_customer_idx` ON `bill` (`customer_name`);--> statement-breakpoint
CREATE INDEX `bill_prev_version_idx` ON `bill` (`previous_version_id`);--> statement-breakpoint
CREATE INDEX `bill_party_date_idx` ON `bill` (`party_id`,`business_date`);--> statement-breakpoint
CREATE TRIGGER bill_no_delete BEFORE DELETE ON bill
BEGIN SELECT RAISE(ABORT, 'a saved bill cannot be deleted'); END;--> statement-breakpoint
CREATE TRIGGER bill_only_cancel_update BEFORE UPDATE ON bill
WHEN NOT (
  OLD.status = 'posted' AND NEW.status = 'cancelled'
  AND NEW.user_id IS OLD.user_id AND NEW.id = OLD.id AND NEW.business_id = OLD.business_id AND NEW.shop_id = OLD.shop_id
  AND NEW.created_at = OLD.created_at AND NEW.device_id = OLD.device_id AND NEW.counter_code = OLD.counter_code
  AND NEW.bill_no = OLD.bill_no AND NEW.financial_year = OLD.financial_year
  AND NEW.number_series_id = OLD.number_series_id AND NEW.seq = OLD.seq
  AND NEW.billed_at = OLD.billed_at AND NEW.business_date = OLD.business_date
  AND NEW.party_id IS OLD.party_id AND NEW.customer_name IS OLD.customer_name AND NEW.client_bill_id IS OLD.client_bill_id
  AND NEW.subtotal_paise = OLD.subtotal_paise AND NEW.bill_discount_paise = OLD.bill_discount_paise
  AND NEW.round_off_paise = OLD.round_off_paise AND NEW.total_paise = OLD.total_paise
  AND NEW.doc_title = OLD.doc_title AND NEW.time_zone = OLD.time_zone
  AND NEW.version_no = OLD.version_no AND NEW.previous_version_id IS OLD.previous_version_id
  AND NEW.edit_reason IS OLD.edit_reason AND NEW.price_tier_id IS OLD.price_tier_id
  AND NEW.place_of_supply_state = OLD.place_of_supply_state AND NEW.quotation_id IS OLD.quotation_id
  AND NEW.hlc IS OLD.hlc
)
BEGIN SELECT RAISE(ABORT, 'a saved bill can only be cancelled, not edited'); END;--> statement-breakpoint
CREATE TABLE `__new_bill_line` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`bill_id` text NOT NULL,
	`line_no` integer NOT NULL,
	`variant_id` text NOT NULL,
	`item_name_snapshot` text NOT NULL,
	`unit_snapshot` text NOT NULL,
	`qty_base_milli` integer NOT NULL,
	`unit_price_paise` integer NOT NULL,
	`line_discount_paise` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	`entered_uom` text,
	`qty_entered_milli` integer,
	`tint_formula_id` text,
	`tint_charge_paise` integer,
	`cost_paise` integer,
	`is_returnable` integer DEFAULT 1 NOT NULL,
	`tint_shade_id` text,
	`tint_shade_brand` text,
	`tint_shade_code` text,
	`tint_shade_name` text,
	`batch_id` text,
	`mrp_cap_paise` integer,
	`is_manual_price` integer DEFAULT 0 NOT NULL,
	`bill_discount_share_paise` integer DEFAULT 0 NOT NULL,
	`approval_id` text,
	`quotation_line_id` text,
	FOREIGN KEY (`bill_id`) REFERENCES `bill`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `item_variant`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tint_formula_id`) REFERENCES `tint_formula`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`tint_shade_id`) REFERENCES `tint_shade`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`batch_id`) REFERENCES `item_batch`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bill_line_qty_pos" CHECK("__new_bill_line"."qty_base_milli" > 0),
	CONSTRAINT "bill_line_price_nonneg" CHECK("__new_bill_line"."unit_price_paise" >= 0),
	CONSTRAINT "bill_line_discount_nonneg" CHECK("__new_bill_line"."line_discount_paise" >= 0),
	CONSTRAINT "bill_line_mrp_cap" CHECK("__new_bill_line"."mrp_cap_paise" is null or "__new_bill_line"."unit_price_paise" <= "__new_bill_line"."mrp_cap_paise"),
	CONSTRAINT "bill_line_manual_bool" CHECK("__new_bill_line"."is_manual_price" in (0, 1)),
	CONSTRAINT "bill_line_bill_disc_share_nonneg" CHECK("__new_bill_line"."bill_discount_share_paise" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_bill_line`("id", "business_id", "shop_id", "created_at", "updated_at", "bill_id", "line_no", "variant_id", "item_name_snapshot", "unit_snapshot", "qty_base_milli", "unit_price_paise", "line_discount_paise", "amount_paise", "entered_uom", "qty_entered_milli", "tint_formula_id", "tint_charge_paise", "cost_paise", "is_returnable", "tint_shade_id", "tint_shade_brand", "tint_shade_code", "tint_shade_name", "batch_id", "mrp_cap_paise", "is_manual_price", "bill_discount_share_paise", "approval_id", "quotation_line_id") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "bill_id", "line_no", "variant_id", "item_name_snapshot", "unit_snapshot", "qty_base_milli", "unit_price_paise", "line_discount_paise", "amount_paise", "entered_uom", "qty_entered_milli", "tint_formula_id", "tint_charge_paise", "cost_paise", "is_returnable", "tint_shade_id", "tint_shade_brand", "tint_shade_code", "tint_shade_name", NULL, NULL, 0, 0, NULL, NULL FROM `bill_line`;--> statement-breakpoint
DROP TRIGGER IF EXISTS tint_formula_frozen_update;--> statement-breakpoint
DROP TRIGGER IF EXISTS tint_formula_frozen_delete;--> statement-breakpoint
DROP TRIGGER IF EXISTS tint_formula_line_frozen_insert;--> statement-breakpoint
DROP TRIGGER IF EXISTS tint_formula_line_frozen_update;--> statement-breakpoint
DROP TRIGGER IF EXISTS tint_formula_line_frozen_delete;--> statement-breakpoint
DROP TABLE `bill_line`;--> statement-breakpoint
ALTER TABLE `__new_bill_line` RENAME TO `bill_line`;--> statement-breakpoint
CREATE TRIGGER tint_formula_frozen_update BEFORE UPDATE ON tint_formula
WHEN EXISTS (SELECT 1 FROM bill_line WHERE tint_formula_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'tint_formula: this formula is used on a bill; save a new version'); END;--> statement-breakpoint
CREATE TRIGGER tint_formula_frozen_delete BEFORE DELETE ON tint_formula
WHEN EXISTS (SELECT 1 FROM bill_line WHERE tint_formula_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'tint_formula: this formula is used on a bill; save a new version'); END;--> statement-breakpoint
CREATE TRIGGER tint_formula_line_frozen_insert BEFORE INSERT ON tint_formula_line
WHEN EXISTS (SELECT 1 FROM bill_line WHERE tint_formula_id = NEW.formula_id)
BEGIN SELECT RAISE(ABORT, 'tint_formula_line: this formula is used on a bill; save a new version'); END;--> statement-breakpoint
CREATE TRIGGER tint_formula_line_frozen_update BEFORE UPDATE ON tint_formula_line
WHEN EXISTS (SELECT 1 FROM bill_line WHERE tint_formula_id IN (OLD.formula_id, NEW.formula_id))
BEGIN SELECT RAISE(ABORT, 'tint_formula_line: this formula is used on a bill; save a new version'); END;--> statement-breakpoint
CREATE TRIGGER tint_formula_line_frozen_delete BEFORE DELETE ON tint_formula_line
WHEN EXISTS (SELECT 1 FROM bill_line WHERE tint_formula_id = OLD.formula_id)
BEGIN SELECT RAISE(ABORT, 'tint_formula_line: this formula is used on a bill; save a new version'); END;--> statement-breakpoint
CREATE INDEX `bill_line_bill_idx` ON `bill_line` (`bill_id`);--> statement-breakpoint
CREATE INDEX `bill_line_variant_idx` ON `bill_line` (`variant_id`);--> statement-breakpoint
CREATE INDEX `bill_line_tint_formula_idx` ON `bill_line` (`tint_formula_id`);--> statement-breakpoint
CREATE INDEX `bill_line_quote_line_idx` ON `bill_line` (`quotation_line_id`);--> statement-breakpoint
UPDATE `bill_line`
SET `bill_discount_share_paise` = CAST(
  (SELECT b.bill_discount_paise FROM bill b WHERE b.id = bill_line.bill_id) * bill_line.amount_paise
  / NULLIF((SELECT SUM(l2.amount_paise) FROM bill_line l2 WHERE l2.bill_id = bill_line.bill_id), 0)
  AS INTEGER
)
WHERE (SELECT b.bill_discount_paise FROM bill b WHERE b.id = bill_line.bill_id) > 0
  AND bill_line.amount_paise > 0;--> statement-breakpoint
UPDATE `bill_line`
SET `bill_discount_share_paise` = `bill_discount_share_paise` + (
  (SELECT b.bill_discount_paise FROM bill b WHERE b.id = bill_line.bill_id)
  - (SELECT SUM(l2.bill_discount_share_paise) FROM bill_line l2 WHERE l2.bill_id = bill_line.bill_id)
)
WHERE `id` = (
  SELECT l3.id FROM bill_line l3
  WHERE l3.bill_id = bill_line.bill_id AND l3.amount_paise > 0
  ORDER BY l3.line_no DESC LIMIT 1
)
AND (SELECT b.bill_discount_paise FROM bill b WHERE b.id = bill_line.bill_id) > 0;--> statement-breakpoint
CREATE TRIGGER bill_line_no_update BEFORE UPDATE ON bill_line
BEGIN SELECT RAISE(ABORT, 'bill_line is immutable'); END;--> statement-breakpoint
CREATE TRIGGER bill_line_no_delete BEFORE DELETE ON bill_line
BEGIN SELECT RAISE(ABORT, 'bill_line is immutable'); END;--> statement-breakpoint
CREATE TRIGGER bill_line_new_values BEFORE INSERT ON bill_line
WHEN (NEW.tint_charge_paise IS NOT NULL AND NEW.tint_charge_paise < 0)
  OR (NEW.cost_paise IS NOT NULL AND NEW.cost_paise < 0)
  OR NEW.is_returnable NOT IN (0, 1)
  OR ((NEW.entered_uom IS NULL) <> (NEW.qty_entered_milli IS NULL))
  OR (NEW.qty_entered_milli IS NOT NULL AND NEW.qty_entered_milli <= 0)
BEGIN SELECT RAISE(ABORT, 'bill_line: a tint charge or cost below zero, a returnable flag other than 0 or 1, or an entered unit without its quantity'); END;--> statement-breakpoint
CREATE TRIGGER bill_line_machine_tint_values BEFORE INSERT ON bill_line
WHEN (
  (NEW.tint_shade_id IS NULL AND (
    NEW.tint_shade_brand IS NOT NULL
    OR NEW.tint_shade_code IS NOT NULL
    OR NEW.tint_shade_name IS NOT NULL
  ))
  OR (NEW.tint_shade_id IS NOT NULL AND (
    length(trim(coalesce(NEW.tint_shade_brand, ''))) = 0
    OR length(trim(coalesce(NEW.tint_shade_code, ''))) = 0
    OR length(trim(coalesce(NEW.tint_shade_name, ''))) = 0
    OR NEW.tint_formula_id IS NOT NULL
    OR NEW.is_returnable <> 0
    OR NEW.cost_paise IS NOT NULL
  ))
)
BEGIN SELECT RAISE(ABORT, 'bill_line: machine-tint shade columns must be all null or all non-empty, exclusive with tint_formula_id, non-returnable, and with null cost'); END;--> statement-breakpoint
CREATE TABLE `__new_bill_tender` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`bill_id` text NOT NULL,
	`mode` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`status` text NOT NULL,
	`approval_id` text,
	`reference` text,
	`tendered_paise` integer,
	FOREIGN KEY (`bill_id`) REFERENCES `bill`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`business_id`,`mode`) REFERENCES `tender_mode`(`business_id`,`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`business_id`,`status`) REFERENCES `tender_status`(`business_id`,`code`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bill_tender_amount_nonneg" CHECK("__new_bill_tender"."amount_paise" >= 0),
	CONSTRAINT "bill_tender_ref_len" CHECK("__new_bill_tender"."reference" is null or length("__new_bill_tender"."reference") <= 40),
	CONSTRAINT "bill_tender_tendered_cash" CHECK("__new_bill_tender"."tendered_paise" is null or ("__new_bill_tender"."mode" = 'cash' and "__new_bill_tender"."tendered_paise" >= "__new_bill_tender"."amount_paise"))
);
--> statement-breakpoint
INSERT INTO `__new_bill_tender`("id", "business_id", "shop_id", "created_at", "updated_at", "bill_id", "mode", "amount_paise", "status", "approval_id", "reference", "tendered_paise") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "bill_id", "mode", "amount_paise", "status", "approval_id", NULL, NULL FROM `bill_tender`;--> statement-breakpoint
DROP TABLE `bill_tender`;--> statement-breakpoint
ALTER TABLE `__new_bill_tender` RENAME TO `bill_tender`;--> statement-breakpoint
CREATE INDEX `bill_tender_bill_idx` ON `bill_tender` (`bill_id`);--> statement-breakpoint
CREATE INDEX `bill_tender_status_idx` ON `bill_tender` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `bill_tender_upi_ref_uq` ON `bill_tender` (`business_id`,`reference`) WHERE "bill_tender"."mode" = 'upi' and "bill_tender"."reference" is not null;--> statement-breakpoint
CREATE TRIGGER bill_tender_no_update BEFORE UPDATE ON bill_tender
BEGIN SELECT RAISE(ABORT, 'bill_tender is immutable'); END;--> statement-breakpoint
CREATE TRIGGER bill_tender_no_delete BEFORE DELETE ON bill_tender
BEGIN SELECT RAISE(ABORT, 'bill_tender is immutable'); END;--> statement-breakpoint
CREATE TABLE `__new_shop_profile` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`address` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`series_code` text DEFAULT 'C1' NOT NULL,
	`number_template` text DEFAULT '{series}/{fy}/{seq}' NOT NULL,
	`footer` text DEFAULT '' NOT NULL,
	`receipt_width` text DEFAULT '80mm' NOT NULL,
	`backup_folder` text DEFAULT '' NOT NULL,
	`device_id` text NOT NULL,
	`doc_title` text DEFAULT 'Estimate' NOT NULL,
	`round_bill_total` integer DEFAULT 1 NOT NULL,
	`time_zone` text DEFAULT 'Asia/Kolkata' NOT NULL,
	`theme` text,
	`idle_lock_minutes` integer DEFAULT 5 NOT NULL,
	`cash_variance_alert_paise` integer DEFAULT 20000 NOT NULL,
	`denominations_paise` text DEFAULT '[50000,20000,10000,5000,2000,1000,500,200,100]' NOT NULL,
	`manager_delegated_kinds` text DEFAULT '[]' NOT NULL,
	`upi_vpa` text,
	`upi_payee_name` text,
	`ageing_buckets` text DEFAULT '[30,60,90]' NOT NULL,
	`home_state_code` text DEFAULT '27' NOT NULL,
	`quote_validity_days` integer DEFAULT 7 NOT NULL,
	`gst_registration_type` text DEFAULT 'composition' NOT NULL,
	CONSTRAINT "profile_ageing_buckets" CHECK(json_type(ageing_buckets)='array'),
	CONSTRAINT "profile_quote_validity_days" CHECK(quote_validity_days between 1 and 90),
	CONSTRAINT "profile_gst_reg_type" CHECK(gst_registration_type in ('composition','regular','unregistered')),
	CONSTRAINT "profile_idle_lock_minutes" CHECK(typeof(idle_lock_minutes)='integer' AND idle_lock_minutes BETWEEN 1 AND 60),
	CONSTRAINT "profile_cash_variance_alert_paise" CHECK(typeof(cash_variance_alert_paise)='integer' AND cash_variance_alert_paise>=0),
	CONSTRAINT "profile_denominations_paise" CHECK(json_type(denominations_paise)='array'),
	CONSTRAINT "profile_manager_delegated_kinds" CHECK(json_type(manager_delegated_kinds)='array'),
	CONSTRAINT "shop_profile_name_len" CHECK(length("__new_shop_profile"."name") between 1 and 80),
	CONSTRAINT "shop_profile_address_len" CHECK(length("__new_shop_profile"."address") <= 200),
	CONSTRAINT "shop_profile_phone_len" CHECK(length("__new_shop_profile"."phone") <= 20),
	CONSTRAINT "shop_profile_footer_len" CHECK(length("__new_shop_profile"."footer") <= 200),
	CONSTRAINT "shop_profile_width" CHECK("__new_shop_profile"."receipt_width" in ('58mm','80mm','a4','a5')),
	CONSTRAINT "shop_profile_doc_title_len" CHECK(length(trim("__new_shop_profile"."doc_title")) between 1 and 30),
	CONSTRAINT "shop_profile_round_bool" CHECK("__new_shop_profile"."round_bill_total" in (0, 1)),
	CONSTRAINT "shop_profile_time_zone_len" CHECK(length("__new_shop_profile"."time_zone") between 1 and 64),
	CONSTRAINT "shop_profile_theme" CHECK("__new_shop_profile"."theme" is null or "__new_shop_profile"."theme" in ('system','light','dark'))
);
--> statement-breakpoint
INSERT INTO `__new_shop_profile`("id", "business_id", "shop_id", "created_at", "updated_at", "name", "address", "phone", "series_code", "number_template", "footer", "receipt_width", "backup_folder", "device_id", "doc_title", "round_bill_total", "time_zone", "theme", "idle_lock_minutes", "cash_variance_alert_paise", "denominations_paise", "manager_delegated_kinds", "upi_vpa", "upi_payee_name", "ageing_buckets", "home_state_code", "quote_validity_days", "gst_registration_type") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "name", "address", "phone", "series_code", "number_template", "footer", "receipt_width", "backup_folder", "device_id", "doc_title", "round_bill_total", "time_zone", "theme", "idle_lock_minutes", "cash_variance_alert_paise", "denominations_paise", "manager_delegated_kinds", "upi_vpa", "upi_payee_name", "ageing_buckets", '27', 7, 'composition' FROM `shop_profile`;--> statement-breakpoint
DROP TABLE `shop_profile`;--> statement-breakpoint
ALTER TABLE `__new_shop_profile` RENAME TO `shop_profile`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `item_batch` ADD `mrp_pack_qty_milli` integer DEFAULT 1000 NOT NULL;--> statement-breakpoint
-- Seed lookup rows and Defective location for existing upgraded shops (spec 003 T016, T017)
INSERT OR IGNORE INTO `tender_status` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'settled' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `tender_status` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'pending_confirmation' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `movement_doc_type` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'sales_return' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `movement_type` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`, `direction`, `requires_doc`, `required_doc_type`, `requires_reason`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'edit_reverse', 'in', 1, 'bill', 0 FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `movement_type` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`, `direction`, `requires_doc`, `required_doc_type`, `requires_reason`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'sale_return', 'in', 1, 'sales_return', 0 FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `doc_kind` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'return' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `doc_kind` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'quotation' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `doc_kind` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'credit_note' FROM `shop_profile`;--> statement-breakpoint
INSERT OR IGNORE INTO `exception_kind` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'bill_version_conflict' FROM `shop_profile`;--> statement-breakpoint
INSERT INTO `location` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `name`, `kind`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'Defective', 'defective'
FROM `shop_profile`
WHERE NOT EXISTS (
  SELECT 1 FROM `location` l WHERE l.`shop_id` = `shop_profile`.`shop_id` AND l.`kind` = 'defective'
);--> statement-breakpoint
-- Append-only triggers for Feature 003 financial tables (spec 003 T018)
CREATE TRIGGER `tender_resolution_no_update` BEFORE UPDATE ON `tender_resolution`
BEGIN SELECT RAISE(ABORT, 'tender_resolution is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `tender_resolution_no_delete` BEFORE DELETE ON `tender_resolution`
BEGIN SELECT RAISE(ABORT, 'tender_resolution is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `upi_reference_no_update` BEFORE UPDATE ON `upi_reference`
BEGIN SELECT RAISE(ABORT, 'upi_reference is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `upi_reference_no_delete` BEFORE DELETE ON `upi_reference`
BEGIN SELECT RAISE(ABORT, 'upi_reference is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `sales_return_no_update` BEFORE UPDATE ON `sales_return`
BEGIN SELECT RAISE(ABORT, 'sales_return is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `sales_return_no_delete` BEFORE DELETE ON `sales_return`
BEGIN SELECT RAISE(ABORT, 'sales_return is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `sales_return_line_no_update` BEFORE UPDATE ON `sales_return_line`
BEGIN SELECT RAISE(ABORT, 'sales_return_line is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `sales_return_line_no_delete` BEFORE DELETE ON `sales_return_line`
BEGIN SELECT RAISE(ABORT, 'sales_return_line is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `credit_note_no_update` BEFORE UPDATE ON `credit_note`
BEGIN SELECT RAISE(ABORT, 'credit_note is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `credit_note_no_delete` BEFORE DELETE ON `credit_note`
BEGIN SELECT RAISE(ABORT, 'credit_note is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `quotation_no_update` BEFORE UPDATE ON `quotation`
BEGIN SELECT RAISE(ABORT, 'quotation is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `quotation_no_delete` BEFORE DELETE ON `quotation`
BEGIN SELECT RAISE(ABORT, 'quotation is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `quotation_line_no_update` BEFORE UPDATE ON `quotation_line`
BEGIN SELECT RAISE(ABORT, 'quotation_line is append-only'); END;--> statement-breakpoint
CREATE TRIGGER `quotation_line_no_delete` BEFORE DELETE ON `quotation_line`
BEGIN SELECT RAISE(ABORT, 'quotation_line is append-only'); END;
