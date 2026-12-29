ALTER TABLE `bill_line` ADD `tint_shade_id` text REFERENCES tint_shade(id);--> statement-breakpoint
ALTER TABLE `bill_line` ADD `tint_shade_brand` text;--> statement-breakpoint
ALTER TABLE `bill_line` ADD `tint_shade_code` text;--> statement-breakpoint
ALTER TABLE `bill_line` ADD `tint_shade_name` text;--> statement-breakpoint
ALTER TABLE `item_variant` ADD `system_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `item_variant_system_key_uq` ON `item_variant` (`business_id`,`system_key`) WHERE "item_variant"."system_key" is not null;--> statement-breakpoint
-- Hand-written (spec 020 T016, data-model.md): bill_line is insert-only and never rebuilt, so an
-- insert trigger enforces machine-tint snapshot integrity. Every clause is fully decided (no NULL
-- three-valued propagation).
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
-- Hand-written (spec 020 T016, research D5): seed the hidden Tinting charge family and variant for
-- shops that already exist. A new database has no shop_profile row yet, so these select nothing and
-- seed.ts (systemItemSeed.ts) inserts the identical rows on first run.
INSERT INTO `item_family` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `name`, `kind`, `spec`, `axis_keys`)
SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  `shop_profile`.`business_id`, `shop_profile`.`shop_id`,
  CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER), CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
  'Tinting', 'general', '{}', '[]'
FROM `shop_profile`
WHERE NOT EXISTS (
  SELECT 1 FROM `item_variant`
  WHERE `item_variant`.`business_id` = `shop_profile`.`business_id`
    AND `item_variant`.`system_key` = 'tinting'
);--> statement-breakpoint
INSERT INTO `item_variant` (`id`, `business_id`, `shop_id`, `created_at`, `updated_at`, `family_id`, `item_code`, `display_name`, `base_uom`, `allow_decimal`, `selling_price_paise`, `stock_milli`, `is_active`, `system_key`)
SELECT lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  `shop_profile`.`business_id`, `shop_profile`.`shop_id`,
  CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER), CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER),
  (SELECT `item_family`.`id` FROM `item_family`
   WHERE `item_family`.`business_id` = `shop_profile`.`business_id`
     AND `item_family`.`name` = 'Tinting'
     AND `item_family`.`kind` = 'general'
     AND NOT EXISTS (SELECT 1 FROM `item_variant` WHERE `item_variant`.`family_id` = `item_family`.`id`)
   ORDER BY `item_family`.`rowid` DESC LIMIT 1),
  'SYS-TINTING', 'Tinting', 'pcs', 0, 0, 0, 1, 'tinting'
FROM `shop_profile`
WHERE NOT EXISTS (
  SELECT 1 FROM `item_variant`
  WHERE `item_variant`.`business_id` = `shop_profile`.`business_id`
    AND `item_variant`.`system_key` = 'tinting'
);
