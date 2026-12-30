CREATE TABLE `app_role` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`code` text NOT NULL,
	`label` text NOT NULL,
	`discount_limit_bp` integer,
	`discount_limit_paise` integer,
	CONSTRAINT "role_code" CHECK(code in ('owner','manager','counter','godown','accountant')),
	CONSTRAINT "role_limits" CHECK((discount_limit_bp is null or (typeof(discount_limit_bp)='integer' and discount_limit_bp between 0 and 10000)) and (discount_limit_paise is null or (typeof(discount_limit_paise)='integer' and discount_limit_paise>=0)))
);--> statement-breakpoint
CREATE UNIQUE INDEX `role_shop_code` ON `app_role` (`shop_id`,`code`);--> statement-breakpoint
CREATE TABLE `app_user` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`role_id` text NOT NULL,
	`pin_hash` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`failed_pin_count` integer DEFAULT 0 NOT NULL,
	`locked_until` integer,
	`discount_limit_bp` integer,
	`discount_limit_paise` integer,
	FOREIGN KEY (`role_id`) REFERENCES `app_role`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "user_name" CHECK(length(trim(name)) between 1 and 60),
	CONSTRAINT "user_limits" CHECK((discount_limit_bp is null or (typeof(discount_limit_bp)='integer' and discount_limit_bp between 0 and 10000)) and (discount_limit_paise is null or (typeof(discount_limit_paise)='integer' and discount_limit_paise>=0))),
	CONSTRAINT "user_state" CHECK(is_active in (0,1) and typeof(failed_pin_count)='integer' and failed_pin_count>=0 and length(pin_hash)>0)
);--> statement-breakpoint
CREATE INDEX `user_role` ON `app_user` (`role_id`);--> statement-breakpoint
CREATE TABLE `device` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`kind` text DEFAULT 'desktop' NOT NULL,
	`counter_code` text NOT NULL,
	`label` text NOT NULL,
	`revoked_at` integer,
	CONSTRAINT "desktop_device" CHECK(kind='desktop')
);--> statement-breakpoint
CREATE TABLE `owner_recovery` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`user_id` text NOT NULL,
	`code_hash` text NOT NULL CONSTRAINT "recovery_hash" CHECK (length(trim(code_hash))>0),
	`used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action
);--> statement-breakpoint
CREATE TRIGGER recovery_guard_update BEFORE UPDATE ON owner_recovery
WHEN OLD.used_at IS NOT NULL OR NEW.id IS NOT OLD.id OR NEW.business_id IS NOT OLD.business_id
 OR NEW.shop_id IS NOT OLD.shop_id OR NEW.created_at IS NOT OLD.created_at
 OR NEW.user_id IS NOT OLD.user_id OR NEW.code_hash IS NOT OLD.code_hash
BEGIN SELECT RAISE(ABORT, 'immutable recovery credential'); END;--> statement-breakpoint
CREATE TRIGGER recovery_guard_delete BEFORE DELETE ON owner_recovery
BEGIN SELECT RAISE(ABORT, 'immutable recovery credential'); END;--> statement-breakpoint
CREATE UNIQUE INDEX `unused_recovery` ON `owner_recovery` (`user_id`) WHERE used_at is null;--> statement-breakpoint
CREATE TABLE `role_permission` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`role_id` text NOT NULL,
	`permission` text NOT NULL,
	`mode` text NOT NULL,
	`threshold_paise` integer,
	FOREIGN KEY (`role_id`) REFERENCES `app_role`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "permission_mode" CHECK(mode in ('allow','request','deny')),
	CONSTRAINT "permission_threshold" CHECK(threshold_paise is null or (typeof(threshold_paise)='integer' and threshold_paise>=0))
);--> statement-breakpoint
CREATE UNIQUE INDEX `role_permission_key` ON `role_permission` (`role_id`,`permission`);--> statement-breakpoint
CREATE TABLE `approval_request` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`kind` text NOT NULL,
	`subject_type` text NOT NULL,
	`subject_id` text NOT NULL,
	`subject_fingerprint` text NOT NULL,
	`amount_paise` integer,
	`detail_json` text NOT NULL,
	`requested_by` text NOT NULL,
	`device_id` text NOT NULL,
	`requested_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`status` text DEFAULT 'requested' NOT NULL,
	`decided_by` text,
	`decided_at` integer,
	`decision_mode` text,
	`reason` text,
	`consumed_by_type` text,
	`consumed_by_id` text,
	`consumed_at` integer,
	FOREIGN KEY (`requested_by`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `device`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`decided_by`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "approval_kind" CHECK(kind in ('below_cost','over_discount','over_credit','cancel','return_without_bill','tinted_return','stock_adjust_over_threshold','edit_after_save')),
	CONSTRAINT "approval_details" CHECK(json_valid(detail_json) and (amount_paise is null or typeof(amount_paise)='integer') and expires_at=requested_at+120000),
	CONSTRAINT "approval_status" CHECK(status in ('requested','approved','rejected','expired','consumed') and (status<>'rejected' or length(trim(coalesce(reason,'')))>0)),
	CONSTRAINT "approval_decision" CHECK((decided_by is null and decision_mode is null and decided_at is null and status in ('requested','expired')) or (decided_by is not null and decided_by<>requested_by and decision_mode is not null and decision_mode in ('pin','remote') and decided_at is not null and decided_at>=requested_at and decided_at<expires_at and status<>'requested')),
	CONSTRAINT "approval_consumption" CHECK((status='consumed' and consumed_by_type is not null and consumed_by_id is not null and consumed_at is not null and consumed_at>=decided_at and consumed_at<expires_at) or (status<>'consumed' and consumed_at is null and consumed_by_type is null and consumed_by_id is null))
);--> statement-breakpoint
CREATE INDEX `approval_expiry` ON `approval_request` (`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `approval_subject` ON `approval_request` (`subject_type`,`subject_id`);--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`seq` integer NOT NULL,
	`action` text NOT NULL,
	`entity_type` text,
	`entity_id` text,
	`user_id` text,
	`device_id` text NOT NULL,
	`device_time` integer NOT NULL,
	`server_time` integer,
	`before_json` text,
	`after_json` text,
	`reason` text,
	`prev_hash` text NOT NULL,
	`row_hash` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `device`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "audit_values" CHECK(typeof(seq)='integer' and seq>0 and (user_id is not null or action='pin.failed') and (reason is null or length(reason)<=200)),
	CONSTRAINT "audit_hash" CHECK(length(prev_hash)=64 and length(row_hash)=64 and (prev_hash||row_hash) not glob '*[^0-9a-f]*')
);--> statement-breakpoint
CREATE UNIQUE INDEX `audit_chain` ON `audit_log` (`device_id`,`seq`);--> statement-breakpoint
CREATE INDEX `audit_entity` ON `audit_log` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_action` ON `audit_log` (`action`,`device_time`);--> statement-breakpoint
CREATE TABLE `problem_report` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`screen` text NOT NULL,
	`user_id` text NOT NULL,
	`text` text NOT NULL,
	`photo_path` text,
	`voice_path` text,
	`status` text DEFAULT 'new' NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "problem_values" CHECK(length(text)<=1000 and status in ('new','seen','done'))
);--> statement-breakpoint
CREATE TABLE `cash_count` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`session_id` text NOT NULL,
	`denominations_json` text NOT NULL,
	`total_paise` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `cash_session`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cash_total" CHECK(typeof(total_paise)='integer' and total_paise>=0 and json_type(denominations_json)='object')
);--> statement-breakpoint
CREATE UNIQUE INDEX `cash_count_session_id_unique` ON `cash_count` (`session_id`);--> statement-breakpoint
CREATE TABLE `cash_entry` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`session_id` text NOT NULL,
	`kind` text NOT NULL,
	`amount_paise` integer NOT NULL,
	`doc_type` text,
	`doc_id` text,
	`note` text,
	`user_id` text NOT NULL,
	`occurred_at` integer NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `cash_session`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`kind`) REFERENCES `cash_entry_kind`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`user_id`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cash_amount" CHECK(typeof(amount_paise)='integer')
);--> statement-breakpoint
CREATE INDEX `cash_session_entries` ON `cash_entry` (`session_id`);--> statement-breakpoint
CREATE TABLE `cash_entry_kind` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`code` text NOT NULL,
	`sign` integer NOT NULL,
	`requires_note` integer NOT NULL,
	CONSTRAINT "cash_kind" CHECK(sign in (-1,1) and requires_note in (0,1))
);--> statement-breakpoint
CREATE UNIQUE INDEX `cash_entry_kind_code_unique` ON `cash_entry_kind` (`code`);--> statement-breakpoint
CREATE TABLE `cash_session` (
	`id` text PRIMARY KEY NOT NULL, `business_id` text NOT NULL, `shop_id` text NOT NULL,
	`created_at` integer NOT NULL, `updated_at` integer NOT NULL,
	`counter_code` text NOT NULL,
	`business_date` text NOT NULL,
	`session_no` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`opening_float_paise` integer NOT NULL,
	`opened_by` text NOT NULL,
	`opened_at` integer NOT NULL,
	`expected_paise` integer,
	`counted_paise` integer,
	`variance_paise` integer,
	`variance_reason` text,
	`closed_by` text,
	`closed_at` integer,
	FOREIGN KEY (`opened_by`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`closed_by`) REFERENCES `app_user`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "cash_open" CHECK(typeof(session_no)='integer' and session_no>0 and typeof(opening_float_paise)='integer' and opening_float_paise>=0 and status in ('open','counting','closed')),
	CONSTRAINT "cash_close" CHECK(status<>'closed' or (typeof(expected_paise)='integer' and typeof(counted_paise)='integer' and counted_paise>=0 and variance_paise is not null and variance_paise=counted_paise-expected_paise and closed_by is not null and closed_at is not null and closed_at>=opened_at)),
	CONSTRAINT "cash_reason" CHECK(variance_paise is null or variance_paise=0 or length(trim(coalesce(variance_reason,'')))>0)
);--> statement-breakpoint
CREATE UNIQUE INDEX `cash_shift` ON `cash_session` (`shop_id`,`counter_code`,`business_date`,`session_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `cash_active` ON `cash_session` (`shop_id`,`counter_code`) WHERE status in ('open','counting');--> statement-breakpoint
ALTER TABLE `bill` ADD `user_id` text REFERENCES app_user(id);--> statement-breakpoint
ALTER TABLE `shop_profile` ADD `idle_lock_minutes` integer DEFAULT 5 NOT NULL CONSTRAINT "profile_idle_lock_minutes" CHECK (typeof(idle_lock_minutes)='integer' AND idle_lock_minutes BETWEEN 1 AND 60);--> statement-breakpoint
ALTER TABLE `shop_profile` ADD `cash_variance_alert_paise` integer DEFAULT 20000 NOT NULL CONSTRAINT "profile_cash_variance_alert_paise" CHECK (typeof(cash_variance_alert_paise)='integer' AND cash_variance_alert_paise>=0);--> statement-breakpoint
ALTER TABLE `shop_profile` ADD `denominations_paise` text DEFAULT '[50000,20000,10000,5000,2000,1000,500,200,100]' NOT NULL CONSTRAINT "profile_denominations_paise" CHECK (json_type(denominations_paise)='array');--> statement-breakpoint
ALTER TABLE `shop_profile` ADD `manager_delegated_kinds` text DEFAULT '[]' NOT NULL CONSTRAINT "profile_manager_delegated_kinds" CHECK (json_type(manager_delegated_kinds)='array');--> statement-breakpoint
ALTER TABLE `stock_movement` ADD `user_id` text REFERENCES app_user(id);--> statement-breakpoint
DROP TRIGGER bill_only_cancel_update;--> statement-breakpoint
CREATE TRIGGER bill_only_cancel_update BEFORE UPDATE ON bill
WHEN NOT (
  OLD.status = 'posted' AND NEW.status = 'cancelled'
  AND NEW.user_id IS OLD.user_id AND NEW.id = OLD.id AND NEW.business_id = OLD.business_id AND NEW.shop_id = OLD.shop_id
  AND NEW.created_at = OLD.created_at AND NEW.device_id = OLD.device_id AND NEW.counter_code = OLD.counter_code
  AND NEW.bill_no = OLD.bill_no AND NEW.financial_year = OLD.financial_year
  AND NEW.number_series_id = OLD.number_series_id AND NEW.seq = OLD.seq
  AND NEW.billed_at = OLD.billed_at AND NEW.business_date = OLD.business_date
  AND NEW.customer_name IS OLD.customer_name AND NEW.client_bill_id IS OLD.client_bill_id
  AND NEW.subtotal_paise = OLD.subtotal_paise AND NEW.bill_discount_paise = OLD.bill_discount_paise
  AND NEW.round_off_paise = OLD.round_off_paise AND NEW.total_paise = OLD.total_paise
  AND NEW.doc_title = OLD.doc_title AND NEW.time_zone = OLD.time_zone
)
BEGIN SELECT RAISE(ABORT, 'a saved bill can only be cancelled, not edited'); END;--> statement-breakpoint
CREATE TRIGGER audit_log_guard_delete BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT, 'invalid audit_log delete'); END;--> statement-breakpoint
CREATE TRIGGER cash_entry_guard_delete BEFORE DELETE ON cash_entry
BEGIN SELECT RAISE(ABORT, 'invalid cash_entry delete'); END;--> statement-breakpoint
CREATE TRIGGER cash_count_guard_delete BEFORE DELETE ON cash_count
BEGIN SELECT RAISE(ABORT, 'invalid cash_count delete'); END;--> statement-breakpoint
CREATE TRIGGER cash_session_guard_delete BEFORE DELETE ON cash_session
BEGIN SELECT RAISE(ABORT, 'invalid cash_session delete'); END;--> statement-breakpoint
CREATE TRIGGER approval_request_guard_delete BEFORE DELETE ON approval_request
BEGIN SELECT RAISE(ABORT, 'invalid approval_request delete'); END;--> statement-breakpoint
CREATE TRIGGER app_user_guard_delete BEFORE DELETE ON app_user
BEGIN SELECT RAISE(ABORT, 'invalid app_user delete'); END;--> statement-breakpoint
CREATE TRIGGER problem_report_guard_delete BEFORE DELETE ON problem_report
BEGIN SELECT RAISE(ABORT, 'invalid problem_report delete'); END;--> statement-breakpoint
CREATE TRIGGER audit_log_guard_update BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT, 'invalid audit_log update'); END;--> statement-breakpoint
CREATE TRIGGER cash_entry_guard_update BEFORE UPDATE ON cash_entry
BEGIN SELECT RAISE(ABORT, 'invalid cash_entry update'); END;--> statement-breakpoint
CREATE TRIGGER cash_count_guard_update BEFORE UPDATE ON cash_count
BEGIN SELECT RAISE(ABORT, 'invalid cash_count update'); END;--> statement-breakpoint
CREATE TRIGGER approval_request_guard_insert BEFORE INSERT ON approval_request
WHEN NEW.status <> 'requested'
BEGIN SELECT RAISE(ABORT, 'invalid approval_request insert'); END;--> statement-breakpoint
CREATE TRIGGER approval_request_guard_update BEFORE UPDATE ON approval_request
WHEN NEW.id IS NOT OLD.id OR
  NEW.shop_id IS NOT OLD.shop_id OR
  NEW.business_id IS NOT OLD.business_id OR
  NEW.created_at IS NOT OLD.created_at OR
  NEW.kind IS NOT OLD.kind OR
  NEW.subject_type IS NOT OLD.subject_type OR
  NEW.subject_id IS NOT OLD.subject_id OR
  NEW.subject_fingerprint IS NOT OLD.subject_fingerprint OR
  NEW.amount_paise IS NOT OLD.amount_paise OR
  NEW.detail_json IS NOT OLD.detail_json OR
  NEW.requested_by IS NOT OLD.requested_by OR
  NEW.device_id IS NOT OLD.device_id OR
  NEW.requested_at IS NOT OLD.requested_at OR
  NEW.expires_at IS NOT OLD.expires_at OR
  NOT ((OLD.status='requested' AND NEW.status IN ('approved','rejected','expired')) OR
       (OLD.status='approved' AND NEW.status IN ('consumed','expired'))) OR
  (OLD.status='approved' AND (NEW.decided_by IS NOT OLD.decided_by OR NEW.decided_at IS NOT OLD.decided_at
    OR NEW.decision_mode IS NOT OLD.decision_mode OR NEW.reason IS NOT OLD.reason)) OR
  (NEW.status='expired' AND (NEW.updated_at<OLD.expires_at OR NEW.decided_by IS NOT OLD.decided_by))
BEGIN SELECT RAISE(ABORT, 'invalid approval_request update'); END;--> statement-breakpoint
CREATE TRIGGER cash_session_guard_insert BEFORE INSERT ON cash_session
WHEN NEW.status <> 'open'
BEGIN SELECT RAISE(ABORT, 'invalid cash_session insert'); END;--> statement-breakpoint
CREATE TRIGGER cash_session_guard_update BEFORE UPDATE ON cash_session
WHEN NEW.id IS NOT OLD.id OR
  NEW.shop_id IS NOT OLD.shop_id OR
  NEW.business_id IS NOT OLD.business_id OR
  NEW.created_at IS NOT OLD.created_at OR
  NEW.counter_code IS NOT OLD.counter_code OR
  NEW.business_date IS NOT OLD.business_date OR
  NEW.session_no IS NOT OLD.session_no OR
  NEW.opening_float_paise IS NOT OLD.opening_float_paise OR
  NEW.opened_by IS NOT OLD.opened_by OR
  NEW.opened_at IS NOT OLD.opened_at OR
  NOT ((OLD.status='open' AND NEW.status='counting') OR (OLD.status='counting' AND (NEW.status='closed' OR
    (NEW.status='open' AND NEW.expected_paise IS NULL AND NEW.counted_paise IS NULL
     AND NEW.variance_paise IS NULL AND NEW.variance_reason IS NULL
     AND NEW.closed_by IS NULL AND NEW.closed_at IS NULL))))
BEGIN SELECT RAISE(ABORT, 'invalid cash_session update'); END;--> statement-breakpoint
CREATE TRIGGER problem_report_guard_update BEFORE UPDATE ON problem_report
WHEN NEW.id IS NOT OLD.id OR
  NEW.shop_id IS NOT OLD.shop_id OR
  NEW.business_id IS NOT OLD.business_id OR
  NEW.created_at IS NOT OLD.created_at OR
  NEW.screen IS NOT OLD.screen OR
  NEW.user_id IS NOT OLD.user_id OR
  NEW.text IS NOT OLD.text OR
  NEW.photo_path IS NOT OLD.photo_path OR
  NEW.voice_path IS NOT OLD.voice_path
BEGIN SELECT RAISE(ABORT, 'invalid problem_report update'); END;--> statement-breakpoint
CREATE TRIGGER cash_entry_guard_insert BEFORE INSERT ON cash_entry
WHEN NOT EXISTS (
  SELECT 1 FROM cash_entry_kind k JOIN cash_session s ON s.id=NEW.session_id
  WHERE k.code=NEW.kind AND s.status='open' AND s.shop_id=NEW.shop_id AND s.business_id=NEW.business_id
    AND (k.sign*NEW.amount_paise>0 OR (k.code='opening_float' AND NEW.amount_paise=0))
    AND (k.requires_note=0 OR length(trim(coalesce(NEW.note,'')))>0)
)
BEGIN SELECT RAISE(ABORT, 'invalid cash_entry insert'); END;--> statement-breakpoint
-- Fresh profiles and upgraded shops use the same defaults. Never reset edits on a second device.
CREATE TRIGGER seed_control AFTER INSERT ON device
WHEN NOT EXISTS (SELECT 1 FROM app_role WHERE shop_id=NEW.shop_id)
BEGIN
  INSERT INTO app_role(id,business_id,shop_id,created_at,updated_at,code,label,discount_limit_bp)
  SELECT lower(printf('%08x-%04x-7%s-8%s-%s',NEW.created_at >> 16,NEW.created_at & 65535,substr(hex(randomblob(2)),2),substr(hex(randomblob(2)),2),hex(randomblob(6)))),
    NEW.business_id,NEW.shop_id,NEW.created_at,NEW.updated_at,column1,column2,column3
  FROM (VALUES ('owner','Owner',NULL),('manager','Manager',1000),('counter','Counter',300),
    ('godown','Godown',NULL),('accountant','Accountant',NULL));

  INSERT INTO role_permission(id,business_id,shop_id,created_at,updated_at,role_id,permission,mode,threshold_paise)
  SELECT lower(printf('%08x-%04x-7%s-8%s-%s',NEW.created_at >> 16,NEW.created_at & 65535,substr(hex(randomblob(2)),2),substr(hex(randomblob(2)),2),hex(randomblob(6)))),
    NEW.business_id,NEW.shop_id,NEW.created_at,NEW.updated_at,role.id,column1,
    CASE WHEN instr(column2,role.code)>0 THEN 'allow'
         WHEN instr(column3,role.code)>0 THEN 'request' ELSE 'deny' END,
    CASE WHEN role.code='manager' AND column1='stock.adjust' THEN 0 END
  FROM app_role role CROSS JOIN (VALUES
    ('bill.create','owner manager counter',''),('quote.create','owner manager counter',''),
    ('discount.give','owner manager counter',''),('payment.receive','owner manager counter',''),
    ('bill.below_cost','','owner manager counter'),('bill.cancel','','owner manager counter'),
    ('return.without_bill','','owner manager counter'),('credit.over_limit','','owner manager counter'),
    ('stock.receive','owner manager godown',''),('stock.move','owner manager godown',''),
    ('stock.count','owner manager godown',''),('stock.adjust','manager','owner godown'),
    ('item.edit','owner manager',''),('price.edit','owner manager',''),('tier.edit','owner manager',''),
    ('bill.edit_same_day','owner manager',''),('report.profit','owner accountant',''),
    ('data.export','owner accountant',''),('settings.edit','owner',''),('users.manage','owner','')
  ) WHERE role.shop_id=NEW.shop_id;

  INSERT INTO cash_entry_kind(id,business_id,shop_id,created_at,updated_at,code,sign,requires_note)
  SELECT lower(printf('%08x-%04x-7%s-8%s-%s',NEW.created_at >> 16,NEW.created_at & 65535,substr(hex(randomblob(2)),2),substr(hex(randomblob(2)),2),hex(randomblob(6)))),
    NEW.business_id,NEW.shop_id,NEW.created_at,NEW.updated_at,column1,column2,column3
  FROM (VALUES ('opening_float',1,0),('cash_sale',1,0),('cash_sale_reverse',-1,0),
    ('cash_receipt',1,0),('cash_refund',-1,0),('cash_expense',-1,1),('cash_drop',-1,1),('cash_in_other',1,1))
  WHERE NOT EXISTS (SELECT 1 FROM cash_entry_kind);
END;--> statement-breakpoint
INSERT INTO device(id,business_id,shop_id,created_at,updated_at,counter_code,label)
SELECT device_id,business_id,shop_id,created_at,updated_at,series_code,name FROM shop_profile;
