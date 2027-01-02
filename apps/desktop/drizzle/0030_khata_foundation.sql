CREATE TABLE `doc_kind` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`code` text NOT NULL,
	CONSTRAINT "doc_kind_code_len" CHECK(length("doc_kind"."code") between 1 and 40)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `doc_kind_business_code_uq` ON `doc_kind` (`business_id`,`code`);--> statement-breakpoint
CREATE TABLE `consent_record` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`purpose` text NOT NULL,
	`granted` integer NOT NULL,
	`recorded_at` integer NOT NULL,
	`source` text NOT NULL,
	`notice_version` text,
	`user_id` text,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "consent_record_purpose_enum" CHECK("consent_record"."purpose" in ('transactional','marketing')),
	CONSTRAINT "consent_record_granted_bool" CHECK("consent_record"."granted" in (0, 1)),
	CONSTRAINT "consent_record_source_enum" CHECK("consent_record"."source" in ('counter','import','party_page'))
);
--> statement-breakpoint
CREATE INDEX `consent_record_party_purpose_idx` ON `consent_record` (`party_id`,`purpose`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `party` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_type` text NOT NULL,
	`name` text NOT NULL,
	`address` text,
	`area` text,
	`pin_code` text,
	`gstin` text,
	`price_tier_id` text NOT NULL,
	`credit_limit_paise` integer,
	`credit_days` integer,
	`referred_by_party_id` text,
	`notes` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`price_tier_id`) REFERENCES `price_tier`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`referred_by_party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "party_type_enum" CHECK("party"."party_type" in ('customer','contractor','dealer','distributor','staff')),
	CONSTRAINT "party_name_len" CHECK(length("party"."name") between 1 and 80 and "party"."name" = trim("party"."name")),
	CONSTRAINT "party_address_len" CHECK("party"."address" is null or length("party"."address") <= 200),
	CONSTRAINT "party_area_len" CHECK("party"."area" is null or length("party"."area") <= 60),
	CONSTRAINT "party_pin_code_digits" CHECK("party"."pin_code" is null or (length("party"."pin_code") = 6 and "party"."pin_code" not glob '*[^0-9]*')),
	CONSTRAINT "party_gstin_shape" CHECK("party"."gstin" is null or (length("party"."gstin") = 15 and "party"."gstin" = upper("party"."gstin"))),
	CONSTRAINT "party_credit_limit_nonneg" CHECK("party"."credit_limit_paise" is null or "party"."credit_limit_paise" >= 0),
	CONSTRAINT "party_credit_days_range" CHECK("party"."credit_days" is null or "party"."credit_days" between 0 and 365),
	CONSTRAINT "party_referrer_not_self" CHECK("party"."referred_by_party_id" is null or "party"."referred_by_party_id" <> "party"."id"),
	CONSTRAINT "party_notes_len" CHECK("party"."notes" is null or length("party"."notes") <= 500),
	CONSTRAINT "party_active_bool" CHECK("party"."is_active" in (0, 1))
);
--> statement-breakpoint
CREATE INDEX `party_name_nocase_idx` ON `party` (`business_id`,"name" COLLATE NOCASE);--> statement-breakpoint
CREATE INDEX `party_type_active_idx` ON `party` (`party_type`,`is_active`);--> statement-breakpoint
CREATE TABLE `party_phone` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`phone` text NOT NULL,
	`is_primary` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "party_phone_digits" CHECK(length("party_phone"."phone") = 10 and "party_phone"."phone" not glob '*[^0-9]*'),
	CONSTRAINT "party_phone_primary_bool" CHECK("party_phone"."is_primary" in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `party_phone_party_phone_uq` ON `party_phone` (`party_id`,`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `party_phone_primary_uq` ON `party_phone` (`party_id`) WHERE "party_phone"."is_primary" = 1;--> statement-breakpoint
CREATE INDEX `party_phone_phone_idx` ON `party_phone` (`phone`);--> statement-breakpoint
CREATE TABLE `party_price` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`variant_id` text NOT NULL,
	`price_paise` integer NOT NULL,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`variant_id`) REFERENCES `item_variant`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "party_price_nonneg" CHECK("party_price"."price_paise" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `party_price_party_variant_uq` ON `party_price` (`party_id`,`variant_id`);--> statement-breakpoint
CREATE TABLE `ledger_allocation` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`settling_entry_id` text NOT NULL,
	`settled_entry_id` text NOT NULL,
	`amount_paise` integer NOT NULL,
	FOREIGN KEY (`settling_entry_id`) REFERENCES `party_ledger_entry`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`settled_entry_id`) REFERENCES `party_ledger_entry`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "ledger_allocation_nonzero" CHECK("ledger_allocation"."amount_paise" <> 0),
	CONSTRAINT "ledger_allocation_distinct" CHECK("ledger_allocation"."settling_entry_id" <> "ledger_allocation"."settled_entry_id")
);
--> statement-breakpoint
CREATE INDEX `ledger_allocation_settled_idx` ON `ledger_allocation` (`settled_entry_id`);--> statement-breakpoint
CREATE INDEX `ledger_allocation_settling_idx` ON `ledger_allocation` (`settling_entry_id`);--> statement-breakpoint
CREATE TABLE `ledger_entry_type` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`code` text NOT NULL,
	`sign` text NOT NULL,
	CONSTRAINT "ledger_entry_type_code_len" CHECK(length("ledger_entry_type"."code") between 1 and 40),
	CONSTRAINT "ledger_entry_type_sign_enum" CHECK("ledger_entry_type"."sign" in ('positive','negative','either'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ledger_entry_type_business_code_uq` ON `ledger_entry_type` (`business_id`,`code`);--> statement-breakpoint
CREATE TABLE `message_template` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`code` text NOT NULL,
	`kind` text NOT NULL,
	`language` text NOT NULL,
	`body` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "message_template_kind_enum" CHECK("message_template"."kind" in ('reminder','statement')),
	CONSTRAINT "message_template_language_enum" CHECK("message_template"."language" in ('en','hi')),
	CONSTRAINT "message_template_body_len" CHECK(length("message_template"."body") between 1 and 1000),
	CONSTRAINT "message_template_active_bool" CHECK("message_template"."is_active" in (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `message_template_business_code_uq` ON `message_template` (`business_id`,`code`);--> statement-breakpoint
CREATE TABLE `party_balance` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`balance_paise` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `party_balance_party_uq` ON `party_balance` (`party_id`);--> statement-breakpoint
CREATE TABLE `party_ledger_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`entry_type` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`doc_type` text,
	`doc_id` text,
	`business_date` text NOT NULL,
	`note` text,
	`approval_id` text,
	`import_batch_id` text,
	`user_id` text,
	`device_id` text NOT NULL,
	`occurred_at` integer NOT NULL,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_id`) REFERENCES `approval_request`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`business_id`,`entry_type`) REFERENCES `ledger_entry_type`(`business_id`,`code`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "party_ledger_entry_nonzero" CHECK("party_ledger_entry"."amount_paise" <> 0),
	CONSTRAINT "party_ledger_entry_doc_type" CHECK("party_ledger_entry"."doc_type" is null or "party_ledger_entry"."doc_type" in ('bill','payment','sales_return','import_batch','purchase_bill','debit_note')),
	CONSTRAINT "party_ledger_entry_date_format" CHECK("party_ledger_entry"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
	CONSTRAINT "party_ledger_entry_note_len" CHECK("party_ledger_entry"."note" is null or length("party_ledger_entry"."note") <= 200),
	CONSTRAINT "party_ledger_entry_note_required" CHECK("party_ledger_entry"."entry_type" not in ('adjustment','payment_reverse') or ("party_ledger_entry"."note" is not null and length(trim("party_ledger_entry"."note")) > 0)),
	CONSTRAINT "party_ledger_entry_approval_required" CHECK("party_ledger_entry"."entry_type" <> 'adjustment' or "party_ledger_entry"."approval_id" is not null)
);
--> statement-breakpoint
CREATE INDEX `party_ledger_entry_party_date_idx` ON `party_ledger_entry` (`party_id`,`business_date`);--> statement-breakpoint
CREATE INDEX `party_ledger_entry_doc_idx` ON `party_ledger_entry` (`doc_type`,`doc_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `party_ledger_opening_once_uq` ON `party_ledger_entry` (`party_id`) WHERE "party_ledger_entry"."entry_type" = 'opening_balance';--> statement-breakpoint
CREATE TABLE `payment` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`client_payment_id` text NOT NULL,
	`direction` text DEFAULT 'in' NOT NULL,
	`party_id` text NOT NULL,
	`mode` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`reference` text,
	`cheque_no` text,
	`cheque_bank` text,
	`cheque_date` text,
	`receipt_no` text NOT NULL,
	`number_series_id` text NOT NULL,
	`seq` integer NOT NULL,
	`business_date` text NOT NULL,
	`received_at` integer NOT NULL,
	`user_id` text,
	`device_id` text NOT NULL,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`number_series_id`) REFERENCES `number_series`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "payment_direction_enum" CHECK("payment"."direction" in ('in','out')),
	CONSTRAINT "payment_mode_enum" CHECK("payment"."mode" in ('cash','upi','cheque','bank_transfer')),
	CONSTRAINT "payment_amount_pos" CHECK("payment"."amount_paise" > 0),
	CONSTRAINT "payment_ref_required" CHECK("payment"."mode" not in ('upi','bank_transfer') or ("payment"."reference" is not null and length(trim("payment"."reference")) > 0)),
	CONSTRAINT "payment_cheque_required" CHECK("payment"."mode" <> 'cheque' or ("payment"."cheque_no" is not null and length(trim("payment"."cheque_no")) > 0 and "payment"."cheque_bank" is not null and length(trim("payment"."cheque_bank")) > 0 and "payment"."cheque_date" is not null and "payment"."cheque_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
	CONSTRAINT "payment_receipt_len" CHECK(length("payment"."receipt_no") between 1 and 16),
	CONSTRAINT "payment_date_format" CHECK("payment"."business_date" glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payment_client_id_uq` ON `payment` (`shop_id`,`client_payment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_receipt_no_uq` ON `payment` (`shop_id`,`receipt_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `payment_upi_ref_uq` ON `payment` (`business_id`,`reference`) WHERE "payment"."mode" = 'upi';--> statement-breakpoint
CREATE INDEX `payment_party_date_idx` ON `payment` (`party_id`,`business_date`);--> statement-breakpoint
CREATE TABLE `reminder_log` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`party_id` text NOT NULL,
	`kind` text NOT NULL,
	`template_code` text NOT NULL,
	`language` text NOT NULL,
	`channel` text NOT NULL,
	`phone` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`prepared_at` integer NOT NULL,
	`user_id` text,
	FOREIGN KEY (`party_id`) REFERENCES `party`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "reminder_log_kind_enum" CHECK("reminder_log"."kind" in ('statement','reminder','receipt')),
	CONSTRAINT "reminder_log_language_enum" CHECK("reminder_log"."language" in ('en','hi')),
	CONSTRAINT "reminder_log_channel_enum" CHECK("reminder_log"."channel" in ('whatsapp_link','print'))
);
--> statement-breakpoint
CREATE INDEX `reminder_log_party_time_idx` ON `reminder_log` (`party_id`,`prepared_at`);--> statement-breakpoint
INSERT OR IGNORE INTO `doc_kind` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'bill' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'receipt' FROM `shop_profile`;
--> statement-breakpoint
INSERT OR IGNORE INTO `tender_mode` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'credit' FROM `shop_profile`;
--> statement-breakpoint
INSERT OR IGNORE INTO `ledger_entry_type` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`, `sign`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'opening_balance', 'either' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'bill_credit', 'positive' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'bill_cancel_reverse', 'negative' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'bill_edit_reverse', 'negative' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'credit_note', 'negative' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'payment', 'negative' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'payment_reverse', 'positive' FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'adjustment', 'either' FROM `shop_profile`;
--> statement-breakpoint
INSERT OR IGNORE INTO `message_template` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `code`, `kind`, `language`, `body`, `is_active`)
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'reminder_en', 'reminder', 'en', 'Namaste {name}, your overdue balance at {shop_name} is {amount} (oldest bill {oldest_bill}). Please pay via UPI {upi_id}. Thank you.', 1 FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'reminder_hi', 'reminder', 'hi', 'नमस्ते {name}, {shop_name} में आपका बकाया {amount} है (सबसे पुराना बिल {oldest_bill})। कृपया UPI {upi_id} पर भुगतान करें। धन्यवाद।', 1 FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'statement_en', 'statement', 'en', 'Namaste {name}, please find your account statement from {shop_name}. Closing balance: {amount}. UPI: {upi_id}.', 1 FROM `shop_profile`
UNION ALL
SELECT lower(hex(randomblob(16))), `business_id`, `shop_id`, `created_at`, `updated_at`, 'statement_hi', 'statement', 'hi', 'नमस्ते {name}, कृपया {shop_name} का खाता विवरण देखें। कुल बकाया: {amount}। UPI: {upi_id}।', 1 FROM `shop_profile`;
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_number_series` (
	`id` text PRIMARY KEY NOT NULL,
	`business_id` text NOT NULL,
	`shop_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`counter_code` text NOT NULL,
	`financial_year` text NOT NULL,
	`doc_kind` text DEFAULT 'bill' NOT NULL,
	`template` text NOT NULL,
	`last_seq` integer NOT NULL,
	FOREIGN KEY (`business_id`,`doc_kind`) REFERENCES `doc_kind`(`business_id`,`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_number_series`("id", "business_id", "shop_id", "created_at", "updated_at", "counter_code", "financial_year", "doc_kind", "template", "last_seq") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "counter_code", "financial_year", 'bill', "template", "last_seq" FROM `number_series`;--> statement-breakpoint
DROP TABLE `number_series`;--> statement-breakpoint
ALTER TABLE `__new_number_series` RENAME TO `number_series`;--> statement-breakpoint
CREATE UNIQUE INDEX `number_series_uq` ON `number_series` (`shop_id`,`counter_code`,`financial_year`,`doc_kind`);--> statement-breakpoint
ALTER TABLE `bill` ADD `party_id` text REFERENCES party(id);--> statement-breakpoint
ALTER TABLE `bill_tender` ADD `approval_id` text REFERENCES approval_request(id);--> statement-breakpoint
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
	CONSTRAINT "profile_ageing_buckets" CHECK(json_type(ageing_buckets)='array'),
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
INSERT INTO `__new_shop_profile`("id", "business_id", "shop_id", "created_at", "updated_at", "name", "address", "phone", "series_code", "number_template", "footer", "receipt_width", "backup_folder", "device_id", "doc_title", "round_bill_total", "time_zone", "theme", "idle_lock_minutes", "cash_variance_alert_paise", "denominations_paise", "manager_delegated_kinds", "upi_vpa", "upi_payee_name", "ageing_buckets") SELECT "id", "business_id", "shop_id", "created_at", "updated_at", "name", "address", "phone", "series_code", "number_template", "footer", "receipt_width", "backup_folder", "device_id", "doc_title", "round_bill_total", "time_zone", "theme", "idle_lock_minutes", "cash_variance_alert_paise", "denominations_paise", "manager_delegated_kinds", NULL, NULL, '[30,60,90]' FROM `shop_profile`;--> statement-breakpoint
DROP TABLE `shop_profile`;--> statement-breakpoint
ALTER TABLE `__new_shop_profile` RENAME TO `shop_profile`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TRIGGER `party_ledger_entry_sign_check` BEFORE INSERT ON `party_ledger_entry`
BEGIN
  SELECT CASE
    WHEN (SELECT `sign` FROM `ledger_entry_type` WHERE `business_id` = NEW.`business_id` AND `code` = NEW.`entry_type`) = 'positive' AND NEW.`amount_paise` <= 0
      THEN RAISE(ABORT, 'party_ledger_entry: entry_type requires a positive amount')
    WHEN (SELECT `sign` FROM `ledger_entry_type` WHERE `business_id` = NEW.`business_id` AND `code` = NEW.`entry_type`) = 'negative' AND NEW.`amount_paise` >= 0
      THEN RAISE(ABORT, 'party_ledger_entry: entry_type requires a negative amount')
  END;
END;
--> statement-breakpoint
CREATE TRIGGER `party_ledger_entry_no_update` BEFORE UPDATE ON `party_ledger_entry`
BEGIN SELECT RAISE(ABORT, 'party_ledger_entry is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `party_ledger_entry_no_delete` BEFORE DELETE ON `party_ledger_entry`
BEGIN SELECT RAISE(ABORT, 'party_ledger_entry is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `ledger_allocation_bounds_check` BEFORE INSERT ON `ledger_allocation`
BEGIN
  SELECT CASE
    WHEN (SELECT `party_id` FROM `party_ledger_entry` WHERE `id` = NEW.`settling_entry_id`)
      <> (SELECT `party_id` FROM `party_ledger_entry` WHERE `id` = NEW.`settled_entry_id`)
      THEN RAISE(ABORT, 'ledger_allocation: entries must belong to the same party')
    WHEN (SELECT COALESCE(SUM(`amount_paise`), 0) FROM `ledger_allocation` WHERE `settling_entry_id` = NEW.`settling_entry_id`) + NEW.`amount_paise` < 0
      OR (SELECT COALESCE(SUM(`amount_paise`), 0) FROM `ledger_allocation` WHERE `settling_entry_id` = NEW.`settling_entry_id`) + NEW.`amount_paise` > (SELECT ABS(`amount_paise`) FROM `party_ledger_entry` WHERE `id` = NEW.`settling_entry_id`)
      THEN RAISE(ABORT, 'ledger_allocation: settling entry allocation out of bounds')
    WHEN (SELECT COALESCE(SUM(`amount_paise`), 0) FROM `ledger_allocation` WHERE `settled_entry_id` = NEW.`settled_entry_id`) + NEW.`amount_paise` < 0
      OR (SELECT COALESCE(SUM(`amount_paise`), 0) FROM `ledger_allocation` WHERE `settled_entry_id` = NEW.`settled_entry_id`) + NEW.`amount_paise` > (SELECT ABS(`amount_paise`) FROM `party_ledger_entry` WHERE `id` = NEW.`settled_entry_id`)
      THEN RAISE(ABORT, 'ledger_allocation: settled entry allocation out of bounds')
  END;
END;
--> statement-breakpoint
CREATE TRIGGER `ledger_allocation_no_update` BEFORE UPDATE ON `ledger_allocation`
BEGIN SELECT RAISE(ABORT, 'ledger_allocation is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `ledger_allocation_no_delete` BEFORE DELETE ON `ledger_allocation`
BEGIN SELECT RAISE(ABORT, 'ledger_allocation is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `payment_no_update` BEFORE UPDATE ON `payment`
BEGIN SELECT RAISE(ABORT, 'payment is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `payment_no_delete` BEFORE DELETE ON `payment`
BEGIN SELECT RAISE(ABORT, 'payment is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `consent_record_no_update` BEFORE UPDATE ON `consent_record`
BEGIN SELECT RAISE(ABORT, 'consent_record is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `consent_record_no_delete` BEFORE DELETE ON `consent_record`
BEGIN SELECT RAISE(ABORT, 'consent_record is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `reminder_log_no_update` BEFORE UPDATE ON `reminder_log`
BEGIN SELECT RAISE(ABORT, 'reminder_log is append-only'); END;
--> statement-breakpoint
CREATE TRIGGER `reminder_log_no_delete` BEFORE DELETE ON `reminder_log`
BEGIN SELECT RAISE(ABORT, 'reminder_log is append-only'); END;