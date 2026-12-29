# Research: Machine-tinted paint

Decisions made while planning, with what was weighed. Facts that are not verified are open items, not decisions.

## Decisions

**D1. Extend the bill line, not a new table.** Add nullable shade columns to `bill_line`; tint only is a line on a seeded charge item. Alternatives: a separate machine-tint table joined to the line (one more table, more joins to print and to read last price, and tint only still needs a charge item); a bill line with no item (needs `bill_line` rebuilt, and bill lines are immutable). Why: the smallest additive change that keeps saved bills intact. Trade-off: the line gains columns only some lines use. Industry practice: none found; not claimed.

**D2. Snapshot the shade on the line.** Copy brand, code and name as text and keep the shade id too. The text is what prints; the id is for the last-price lookup. Why: a renamed or merged shade must not change a saved bill (constitution I); `item_name_snapshot` already works this way. Trade-off: four columns instead of one.

**D3. Counter shades are library shades.** Save with source `library`, so the existing unique index on brand + code applies. Alternative: a new source value `counter` (the source enum check would force a table rebuild; the existing `custom` source requires a customer or site label). Code is trimmed and upper-cased by a core function; the name defaults to the code (the column requires 1 to 60 characters).

**D4. A system key marks charge items.** One nullable text column `system_key` on `item_variant`, unique per business when set. A variant with a key never tracks stock. First key: `tinting`. Spec 006's delivery charge reuses it. Alternatives: an `is_stocked` flag (same effect, but a charge item still needs a way to be found, so two columns); a new item kind (rebuilds the kind enum table). Trade-off: "no stock" is implied by the key, so a core function `isStocklessVariant` is the one place that says so, with a test.

**D5. The Tinting item exists from the start.** Inserted by the first-run seed and by the migration for existing shops, the same pattern as spec 002's catalogue rows (0016, and the test that proves both give the same rows). Alternative: create it on the first tint-only bill (writes item rows inside a bill transaction; mixes concerns). The item is hidden from every list read with `system_key is null`; the tests seed it and check each list.

**D6. Amount rule in core.** Above ₹0; below the plain can price is a warning the screen shows, not a block. The service enforces only "above ₹0" and "machine tint present for a system-key item". Alternative: block below the plain price (rejected: the owner said the machine has the final say).

**D7. The formula flow stays.** `tint` (formula) and `machineTint` are exclusive on a line. The old picker stays as "Mix by formula", shown only when the base has a formula. Tint charges tab stays, labelled "formula flow". Why: spec 002 is built and used in the demo; removing it is a separate decision.

**D8. Last price comes from bills.** Read the latest non-cancelled bill line with the same shade id and base variant. Nothing is written to `tint_shade_price`, which the formula flow treats as authoritative.

**D9. Import selection by exclusion.** The commit takes `excludeKeys` (rows left unticked) so "select all" on 3,000 rows sends nothing. Keys are produced with the preview; unknown keys are refused; an empty selection is refused. The preview lists the first rows, with a paged command for more. Alternative: send the ticked keys (3,000 keys per save). Possible duplicates start unticked, so they sit in `excludeKeys`.

**D10. Returns.** Machine-tint lines are saved non-returnable (the existing `is_returnable` column). The owner-approved return with reduced value stays with spec 003 (FR-TNT-007) and applies to tinted cans only; tint only has nothing to return.

## Open items (not stated as fact)

| # | Item | Who answers | When |
| --- | --- | --- | --- |
| OI-1 | Tax treatment of a tint-only line: goods or service | Shop's CA, in feature 008 | Before 008 exports |
| OI-2 | Legal Metrology view of tinting (same as 002 OI-4) | Brand rep or Legal Metrology office | Before go-live |
| OI-3 | Whether the machine's amount already includes tax in the owner's practice | Owner | M1 |
| OI-4 | **Measured (2026-12-29, M2/M6):** 100,000 `bill_line` rows (1,000 bills × 100 lines, 100 matching) on the same `baseVariantId` queried 10 times via `findLastMachinePrice` using existing `bill_line_variant_idx` measured **p50 8.77 ms / p95 9.41 ms** (min 8.62 ms) on Apple M5 (macOS 26.6.2, darwin arm64, Electron 43.8.13 / Node v24.22.3), well within the 50 ms budget enforced by `apps/desktop/tests/integration/tintLastPricePerf.test.ts`. No extra index on `tint_shade_id` is needed. | Benchmark (`tintLastPricePerf.test.ts`) | Closed (M2/M6) |
| OI-5 | **Resolved**: Verified `apps/desktop/src/main/db/itemSchema.ts` (`itemVariant` and `variantChecks`). `item_code` has only `item_variant_code_uq` on `(business_id, item_code)` and no format/regex CHECK. Using reserved code `SYS-TINTING` (never produced by the `ITM-0001` counter) satisfies every `item_variant` CHECK and cannot collide with shop items. | Builder (verified in `itemSchema.ts`) | M1 (closed) |
