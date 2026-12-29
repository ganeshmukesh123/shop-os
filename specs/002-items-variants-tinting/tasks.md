---
description: "Task list for feature 002: item families, variants, search, merge, paint fields, labels, import and tinting"
---

# Tasks: Items - Variants, Names and Paint Tinting

**Input**: Design documents from `/specs/002-items-variants-tinting/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ipc-commands.md, quickstart.md. Feature 001 phase 7 (T073 to T090) merged.

**Tests**: Included and written first. Constitution VI requires tests before code for `packages/core` and for anything that writes bills, stock or ledger (tinted bills, merges, conversions on bills). Each test task must fail before its implementation task starts.

**Organization**: One phase per user story in spec priority order (US1, US2, US3 are P1; US4 is P2). US5 (V2, V3 and Later items: kits, substitutes, ISI capture, colorant alerts, item notes, machine import) is **not planned**: constitution VII keeps V2 and later items out until their own spec starts.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4
- `core` = `packages/core`, `desktop` = `apps/desktop`. Every service and component folder holds its `constants.ts`, `types.ts` and tests.

---

## Phase 1: Setup

- [ ] T001 Confirm 001 tasks T073 to T090 are merged on `main`; if any is open, finish it first and note it in `specs/002-items-variants-tinting/plan.md` under Milestone Plan
- [x] T002 Ask the owner OD-1 to OD-4 in `specs/002-items-variants-tinting/research.md` and write each answer and its date under "Owner decisions needed" _(2026-11-27: owner accepted all four recommendations)_
- [x] T003 [P] Create empty module folders with `index.ts` barrels: `core/src/catalogue/`, `core/src/units/`, `core/src/search/`, `core/src/tinting/`, `core/src/import/`, and export them from `core/src/index.ts` _(verified 2026-12-29: all five folders exist and their modules are re-exported directly from `packages/core/src/index.ts` without sub-folder `index.ts` barrels)_

---

## Phase 2: Foundational (M1, 4 to 10 Jan 2027)

**Purpose**: Core rules and schema every story needs. No story starts before this phase is done.

### Core rules, tests first

- [x] T004 [P] Write tests in `core/tests/catalogue/axisSignature.test.ts`: keys sorted, `key=value` joined by `|` (for `{ size: "0.5 in", class: "4 kg" }` the signature is `class=4 kg|size=0.5 in`), empty axes give `''`, values trimmed, unknown keys rejected; `base_type` and `pack_size` are valid keys
- [x] T005 [P] Write tests in `core/tests/catalogue/variantCombinations.test.ts`: 3 sizes x 2 classes give 6 combinations in grid order; 5 axes rejected with `TOO_MANY_AXES` and the message "A family can have at most 4 variant attributes"; the 8 Generic keys (size, gauge, shade, pack_size, colour, length, rating, brand) plus `class` and `base_type` are accepted; unknown keys give `UNKNOWN_ATTRIBUTE`
- [x] T006 [P] Write tests in `core/tests/units/unitConversion.test.ts`: 2 rolls at `factor_milli` 90000 give 180000 milli; 0.33 roll at 90000 gives 29700 milli (29.7 m); 0.333 roll at 90500 gives `INEXACT_CONVERSION`; 0.5 box of 10 pcs gives 5000 milli; a factor of 0 or below is rejected; results above the safe integer limit are rejected
- [x] T007 [P] Write tests in `core/tests/search/normaliseSearchText.test.ts` and `core/tests/search/editDistance.test.ts`: NFC, lower case, Latin diacritics removed, Devanagari kept; Damerau-Levenshtein "elbow"/"elbwo" = 1, "paipa"/"pipe" = 2; `editDistanceWithin` stops early above the limit
- [x] T008 [P] Write tests in `core/tests/search/rankSearchMatches.test.ts`: tier order exact barcode or code, whole word, prefix, fuzzy (distance 1 for 4 to 7 characters, 2 for 8 or more); within a tier more `bill_count_90d` first; a multi-variant family appears once as a family row
- [x] T009 [P] Write tests in `core/tests/catalogue/variantDraft.test.ts` for `validateVariantDraft`: for family kind `base_paint`, `colorant`, `paint` or `thinner_solvent`, `petroleum_class`, `declared_qty_milli` and `declared_uom` are required (`MISSING_PAINT_FIELDS`); `sealed_pack_only` with `allow_decimal` 1 gives `SEALED_PACK_DECIMAL`; `warranty_months` 0 to 120; `trade_label` up to 20 characters; `location_tag` up to 30

- [x] T089 [US1] Add FR-002 boundary tests to `core/tests/catalogue/variantCombinations.test.ts` after T005: 10 × 10 × 5 axis values generate all 500 combinations; 10 × 10 × 6 axis values are refused with `TOO_MANY_COMBINATIONS` and the requested count (600) in the error message.
- [x] T010 [P] Implement `core/src/catalogue/axisSignature.ts` and `core/src/catalogue/variantCombinations.ts` to pass T004 and T005; enforce FR-002’s 500-combination limit to pass T089

- [x] T011 [P] Implement `core/src/units/unitConversion.ts` (`convertToBaseMilli`) to pass T006
- [x] T012 [P] Implement `core/src/search/normaliseSearchText.ts` and `core/src/search/editDistance.ts` to pass T007
- [x] T013 Implement `core/src/search/rankSearchMatches.ts` to pass T008 (depends on T012)
- [x] T014 [P] Implement `core/src/catalogue/variantDraft.ts` to pass T009
- [x] T015 Add new movement types `merge_in` and `merge_out` to `core/src/stock.ts` with tests in `core/tests/stock.test.ts` (signed quantity follows the locations, as 001)

### Schema and migrations (tests on a copy of real data)

- [x] T016 Add catalogue tables to `desktop/src/main/db/schema.ts`: `category` (name 1-80 trimmed, unique among siblings case-insensitive; `default_hsn` 4, 6 or 8 digits), `attribute_def` (8 Generic keys plus `class` and `base_type`), `brand` (name 1-60, unique per business case-insensitive), `uom` (seeded rows of data-model.md), then run `pnpm --filter @shopos/desktop db:generate` (migration 0016) _(2026-11-27: tables in `db/catalogueSchema.ts`, re-exported from `schema.ts`; the seed rows come from `catalogueSeed.ts` on first run and from hand-written INSERTs in 0016 for an existing shop; drizzle-kit split the `coalesce(parent_id, '')` index expression at its comma, fixed by hand in the SQL; `catalogueTables.test.ts`, 12 tests)_
- [x] T017 Add family and variant columns to `desktop/src/main/db/schema.ts`: `item_family.kind` (`general` default, `base_paint`, `colorant`, `paint`, `thinner_solvent`), `category_id`, `brand_id`, `spec` (JSON, default `{}`), `axis_keys` (JSON array, `json_array_length(axis_keys) <= 4`); `item_variant.axes`, `axis_signature` (`UNIQUE(family_id, axis_signature)`), `purchase_price_paise`, `reorder_level_milli`, `location_tag`, `petroleum_class` (`A`,`B`,`C`,`NA`, default `NA`), `declared_qty_milli` with `declared_uom` (both null or both set), `trade_label`, `sealed_pack_only` (CHECK `sealed_pack_only = 0 or allow_decimal = 0`), `warranty_months` (0-120), `is_serial_tracked`, `merged_into_id` (CHECK `merged_into_id <> id`); generate migration 0017 that sets 001 rows to kind `general`, axes `{}`, signature `''` _(2026-11-27: in `db/itemSchema.ts` (both item tables moved out of `schema.ts`, re-exported). `petroleum_class` is nullable with no default as decided in PR #153, not default `NA` as written above. drizzle-kit copied the new columns from the old tables (SQLite reads a missing name as a text literal) and wrapped the NOCASE index in backticks; both fixed by hand in 0017. `familyVariantColumns.test.ts`, 12 tests)_
- [x] T018 Add `unit_conversion` (`factor_milli > 0`, `UNIQUE(variant_id, uom_code)`), `item_barcode` (index on `code`, not unique; `UNIQUE(variant_id, code)`), `item_search_name` (`UNIQUE(variant_id, name)` case-insensitive), `price_tier` (seed `retail` default, `contractor`, `dealer`), `item_price` (`UNIQUE(variant_id, tier_id)`), `item_batch` (`mrp_paise > 0`, index `(variant_id, received_at)`), `item_sales_stat` to `desktop/src/main/db/schema.ts`; migration 0018 copies any non-null `item_variant.barcode` into `item_barcode` with source `manufacturer` _(2026-11-27: in `db/variantDetailSchema.ts`, migration 0018; price tiers seeded like the catalogue (first-run seed and an INSERT for an existing shop); `unit_conversion.uom_code` is a composite FK to `uom (business_id, code)`; the barcode copy skips an old code the new CHECK would refuse so one bad value cannot stop the upgrade; `variantDetailTables.test.ts`, 13 tests)_
- [x] T019 Rebuild `stock_movement` and `bill_tender` once in migration 0019 (hand-edited SQL in `desktop/drizzle/`; spec 002 FR-003, FR-008, FR-014, FR-017; spec 001 FR-003, FR-012, FR-014, FR-017, FR-018 and PRD FR-STK-001, FR-STK-002; research D17): create the lookup tables of `data-model.md` (`movement_type` with `direction`, `requires_doc`, `requires_reason`; `movement_doc_type`; `tender_mode`; `tender_status`; `exception_kind`); turn the enum columns into foreign keys; replace 001's movement CHECKs with one rule trigger that reads `movement_type`; add the rows `merge_in`, `merge_out` and doc type `item_merge`; test that inserting a new lookup row (for example `transfer` with direction `both`) needs no rebuild; new nullable `batch_id`; copy every row; re-create the append-only triggers; `location.kind` adds `tinted_returns` and a "Tinted returns" row is seeded per shop _(2026-11-27: migration 0019, `db/lookupSchema.ts`, `db/stockSchema.ts`, `db/lookupSeed.ts`. Two additions to the data model: `direction` also takes `either` (exactly one location, for an adjustment, which the data model describes as "in or out"), and `movement_type.required_doc_type` names the document a type must carry (sale: `bill`, merge: `item_merge`), replacing 001's `doc_type = 'bill'` CHECK. Lookups are keyed by `(business_id, code)` like `uom`. A reason is a non-blank `reason_code` or `note`. drizzle-kit selected the new `batch_id` from the old table; fixed by hand. `lookupTables.test.ts` (10 tests; 9 fail with the rule trigger removed) and the 001 rule tests updated to the trigger messages)_
- [x] T020 Add `item_merge_log` (append-only triggers; `action` `merge` or `reverse`; `merge_log_id` unique), `exception_event` (status `open` to `resolved` only, by trigger), tinting tables `tint_shade`, `tint_formula` (`UNIQUE(shade_id, base_variant_id, version)`; no `is_current` column: the current formula is the highest version), `tint_formula_line` (`qty_milli > 0`), `tint_charge_rule`, `tint_shade_price`, and `bill_line` columns `entered_uom`, `qty_entered_milli`, `tint_formula_id`, `tint_charge_paise`, `cost_paise`, `is_returnable` (default 1), plus `bill_line_tint` (append-only) in migration 0022; trigger blocking UPDATE or DELETE of a `tint_formula` or its lines once a `bill_line` points at it; also block INSERT of a line into a used formula and UPDATE that moves a line into a used formula. Allow inserts into unused versions _(2026-11-27: split to keep each PR reviewable: 0020 holds `item_merge_log` and `exception_event` (built, `mergeLogTables.test.ts`); 0021 rejects attempts to replace an existing reversal; 0022 holds the tinting tables, the `bill_line` columns and `bill_line_tint`. Done 2026-11-27 with 0022 (numbered 0021 until 2026-11-28, when 0021 went to the reversal guard): `db/tintSchema.ts`, `tintingTables.test.ts`, 13 tests. The `bill_line` columns are added with ADD COLUMN, not a rebuild of the table holding every saved line; their value rules are the `bill_line_new_values` insert trigger, enough because `bill_line` is insert-only)_
- [x] T021 Write `desktop/tests/integration/migrations002.test.ts`: apply 0016 to 0022 to a database seeded like 001 (items, bills, cancelled bill, movements); every item is a one-variant family with the same id, code and stock; every bill and line is unchanged byte for byte; triggers reject UPDATE and DELETE on `stock_movement`, `bill_line_tint`, `item_merge_log`; INSERT of a new colorant line into a used formula fails even with a distinct colorant, and the same insert into an unused formula version succeeds _(2026-11-27: `migrations002.test.ts`, 5 tests: the same 001 file read before 0016 and after 0022, posted and cancelled bill; bills, lines (plus the six new columns at their defaults), tenders and movements (plus `batch_id` null) unchanged; `foreign_key_check` empty and `integrity_check` ok)_
- [ ] T022 Run the migrations on a backup copy of the owner's database (restored with the backup API, never a copied live file) and record the result in `specs/002-items-variants-tinting/research.md` under D14 _(2026-11-27: NOT run: needs a backup of the owner's real database; the synthetic upgrade is covered by T021)_

### Search index and benchmark

- [x] T023 Write tests in `desktop/src/main/services/search/SearchIndex.test.ts`: build from repositories, update on create, rename, deactivate and merge, query uses `rankSearchMatches` _(2026-11-28: in `services/search/SearchService.test.ts` (the service and index are tested together on a real database), 8 tests; merged variants leave the index and their retained barcodes and search names resolve to the survivor through the whole merge chain)_
- [x] T024 Implement `desktop/src/main/services/search/SearchIndex.ts` and `SearchService.ts` (in-memory, built at start in `desktop/src/main/app/startApp.ts`) _(2026-11-28: `services/search/` (SearchIndex, SearchService, searchRefreshedAfter) and `repositories/SearchSourceRepository/`; built in `buildServices` in `startApp.ts`; `items.create` and `items.update` refresh the item's family after they commit (`searchWiring.test.ts`, 4 tests); the merge service (later 002 task) must call `refreshAfterMerge`, and bill save (T034) `refreshSalesCounts`. No command reads it yet: `items.list` still uses SQL)_
- [x] T025 Write the benchmark `desktop/tests/integration/searchBenchmark.test.ts`: 50,000 generated variants with 2 search names each, 50 queries including typos; record median and 95th percentile in `specs/002-items-variants-tinting/research.md` under OI-2 _(2026-11-28: median 16 ms, p95 20 ms, 3 runs on the development Mac (Apple M5), test run in Electron's Node; recorded under OI-2 with the first run's miss (p95 348 ms) and the fix in PR #173; the packaged app on a slower counter PC is still unmeasured)_

**Checkpoint (M1 exit)**: core green; migrations proven on real data; OI-2 answered.

---

## Phase 3: User Story 1 - Item families with variants (M2, 11 to 24 Jan; P1) MVP

**Goal**: Create a family with up to 4 axes, generate and prune combinations, set units and conversions, bill from a grid.

**Independent Test**: quickstart scenario 1 (3 sizes x 2 classes, 6 variants, delete 1, bill 2 from the grid).

### Tests first

- [x] T026 [P] [US1] Write tests in `core/tests/catalogue/variantGrid.test.ts`: axis 1 rows, axis 2 columns, axes 3 and 4 as tabs, missing combinations are empty cells, inactive cells marked
- [x] T027 [P] [US1] Write tests in `core/tests/catalogue/titleRender.test.ts` and `core/tests/catalogue/categoryDefaults.test.ts`: `{brand} {size} {class}` renders "Supreme 0.5 in 4 kg"; missing values are skipped without double spaces; a child category inherits empty defaults from its nearest ancestor

- [x] T028 [P] [US1] Write tests in `desktop/src/main/services/families/FamilyService.test.ts`: create with 5 of 6 combinations; `DUPLICATE_SIGNATURE`; opening stock writes one `opening` movement per variant; deactivate never deletes; a variant on a saved bill can be deactivated and the bill still reads it; `families.previewVariants` rejects 10 × 10 × 6 axis values with `TOO_MANY_COMBINATIONS` and the requested count (600) in the error message _(2026-11-28: 10 tests; also covers axes that are not the family's, DUPLICATE_NAME, MISSING_PAINT_FIELDS, an unknown unit, a fractional opening on a whole unit, naming from the category template or the family and axis values, and the search refresh)_

- [x] T029 [P] [US1] Write tests in `desktop/tests/integration/billConversion.test.ts`: `bills.save` with `enteredUom` `roll` stores `entered_uom`, `qty_entered_milli` 2000 and `qty_base_milli` 180000, and deducts 180 m; 0.33 roll at 90000 stores 330 entered and 29700 base milli and deducts 29.7 m; 0.333 roll on a separate variant at 90500 fails with `INEXACT_CONVERSION` and writes nothing; `UNKNOWN_UNIT` when no conversion exists _(2026-11-28: written in `tests/integration/billConversion.test.ts` as `describe.skip`, because T034 (BillingService for entered units) waits for PR #126. Un-skipped, all 4 fail for the expected reason today: the entered unit is ignored. Tick with T034, when they pass)_ _(2026-11-28: un-skipped with T034; all 4 pass)_

### Implementation

- [x] T030 [P] [US1] Implement `core/src/catalogue/variantGrid.ts`, `titleRender.ts`, `categoryDefaults.ts` to pass T026 and T027
- [x] T031 [US1] Add Zod schemas and command types for `catalogue.*`, `families.*` and `variants.*` (first table of `contracts/ipc-commands.md`) in `core/src/commands.ts` and `core/src/types.ts` _(2026-11-28: schemas in `core/src/catalogue/familyCommands.ts`, result types in `familyTypes.ts` (types.ts is past its line limit); `familyCommands.test.ts`, 10 tests. Added to `CommandMap` with their handlers in T035. Built for the US1 commands: categories, brands, units, families preview/create/update/addVariants, variants update/setActive/setConversions; setBarcodes, setSearchNames, setPrices and addBatch belong to US2 and US4 and are not in this pass)_
- [ ] T032 [P] [US1] Implement `desktop/src/main/repositories/CatalogueRepository.ts` (categories, brands, units) and `FamilyRepository.ts` (families, variants, conversions, prices, batches) _(2026-11-28: built in `repositories/CatalogueRepository/` and `repositories/FamilyRepository/` (families, variants, conversions); prices and batches are not built yet (US2 and US4 commands), so the box stays open)_

- [x] T033 [US1] Implement `desktop/src/main/services/catalogue/CatalogueService.ts` and `desktop/src/main/services/families/FamilyService.ts` to pass T028; enforce the 500-combination limit in `families.previewVariants`, returning `TOO_MANY_COMBINATIONS` with the requested count in the error message when the limit is exceeded _(2026-11-28: `services/catalogue/` and `services/families/`; T028 passes; also get, update, addVariants, updateVariant, setActive and setConversions (19 family tests, 9 catalogue tests); enforces the 500 cap; refreshes search after create, rename, addVariants, updateVariant and setActive)_

- [x] T034 [US1] Extend `desktop/src/main/services/BillingService.ts` for entered units to pass T029 (conversion via `convertToBaseMilli`, both quantities stored) _(2026-11-28: `services/BillingService/enteredUnits.ts`; a bill line may carry `enteredUom`; the rate is per base unit (the item's own price), so 2 rolls of 90 m at ₹25 a metre bill 180 m = ₹4,500; both quantities are stored; built on #126's branch, merged into the stack unchanged)_
- [x] T035 [US1] Register the commands in `desktop/src/main/ipc/handlers.ts` and the bridge in `desktop/src/preload/bridge.ts` _(2026-11-28: `ipc/familyHandlers.ts`, `IFamilyCommandMap` and `FAMILY_COMMAND_NAMES` in core; the preload bridge exposes every name in COMMAND_NAMES, so it needed no edit; handlers.ts was split first (PR #179); `familyCommands.test.ts`, 6 tests, and 13 new ipcRegistration dispatch cases)_
- [ ] T036 [P] [US1] Build `desktop/src/renderer/features/items/FamilyForm/` (name, kind, category, brand, axis picker limited to 4 with the reason shown) and `VariantPreview/` (combination table with tick boxes, price and opening quantity per row), with a `useFamilyForm` hook holding the logic _(2026-11-28: built: `FamilyForm/` (with `components/FamilyHeaderFields`, `components/AxisPicker`, `useFamilyForm/`) and `VariantPreview/`; 14 tests. Not ticked: light and dark not yet checked by eye, and the form is not yet opened from the Items screen)_
- [ ] T037 [P] [US1] Build `desktop/src/renderer/features/items/UnitConversions/` (alternate units and factors, live example "1 roll = 90 m") _(2026-11-28: built: `UnitConversions/` (with `components/ConversionRowFields`, `useUnitConversions/`); 4 tests. Not ticked: light and dark not yet checked by eye, and the panel is not yet shown on an item screen)_
- [ ] T079 [US4] After T036 and before US3, add paint fields (petroleum class, declared quantity and unit, trade label, sealed pack only), warranty months and serial tracking to `desktop/src/renderer/features/items/FamilyForm/`, with paint fields required for every non-general kind with the message "Petroleum class is required for paint, thinner and solvent items" _(2026-11-28: built: `FamilyForm/components/PaintFields/` and `useFamilyForm/paintDraft.ts`; every kept variant gets the fields through the existing families.create; the required message is exactly the one above; 8 new tests (hook 4, component 3, FamilyService 1). Not ticked: light and dark not yet checked by eye)_
- [ ] T038 [US1] Build `desktop/src/renderer/features/billing/VariantGrid/` (Radix Table, arrow keys, Enter adds; stock shown with a word for negative stock) and open it from the bill search when a family row is chosen _(2026-11-28: built: `features/billing/VariantGrid/` (GridTabs, GridTable, GridCell; arrow keys, Enter adds, "Negative stock" in words); the bill search now uses items.search (#190) and a family row opens the grid; 5 tests; e2e passes. Not ticked: light and dark not yet checked by eye)_
- [ ] T039 [US1] Add a unit selector to the bill line in `desktop/src/renderer/features/billing/` that lists the base unit and the variant's conversions; show "2 roll (180 m)" _(2026-11-28: built: core `evaluateDraft` bills a line typed in another unit at the base quantity and returns `baseQtyMilli`; `BillLineRow/components/LineUnitCell` shows the unit select and "(180 metre)"; `useLineConversions` reads a new line's units from its family; `bills.save` gets the typed unit and quantity; 7 tests (core 5, screen 2); e2e passes. Not ticked: light and dark not yet checked by eye)_
- [x] T040 [US1] Write the e2e spec `desktop/tests/e2e/families.spec.ts` for quickstart scenario 1 and time SC-001 (family with 6 variants in under 2 minutes) _(2026-11-28: `tests/e2e/families.spec.ts` covers steps 1 to 3 (create 6 combinations, untick one, the fifth-attribute refusal, the family row and grid, arrow keys and Enter add "0.75 in 6 kg"); SC-001 measured by the e2e at 1.0 s of screen time for 5 variants, well under 2 minutes. That times the screens, not a person typing: a counter trial by the owner is still the real SC-001 check. Steps 4 to 6 are covered by integration tests (billConversion, FamilyService))_

**Checkpoint**: US1 works alone; quickstart 1 passes.

---

## Phase 4: User Story 2 - Find items by any name and avoid duplicates (M3, 25 to 31 Jan; P1)

**Goal**: Several names per item, typo-tolerant ranked search, duplicate warnings, duplicate-barcode chooser, reversible merge.

**Independent Test**: quickstart scenario 2.

### Tests first

- [x] T041 [P] [US2] Write tests in `core/tests/search/likelyDuplicates.test.ts`: same brand, category and signature flags; names within distance 2 or sharing 60% of trigrams flag; different brand and different name do not _(2026-11-28: 7 tests; rule (a) needs a brand on both, so 001 items with no brand, category or attributes are not all "the same"; "60% of trigrams" is Jaccard over the names' words in sorted order)_
- [x] T042 [P] [US2] Write tests in `desktop/src/main/services/merge/MergeService.test.ts` (writes stock, so before code): merge B (stock 4) into A (stock 10) gives A 14 and B 0 through one `merge_out` and one `merge_in` per location and batch with a non-zero balance (B with 3 on Shop floor and 1 in Godown gives two pairs), doc `item_merge`; barcodes and names move; B inactive with `merged_into_id`; bill lines unchanged; reversal within 30 days restores 10 and 4 and writes a `reverse` log row; reversal on day 31 gives `REVERSAL_WINDOW_CLOSED`; second reversal gives `ALREADY_REVERSED`; different base units give `UNIT_MISMATCH`; negative stock on B moves the other way; duplicate codes and case-insensitive names retain both original rows and metadata through reversal, while noncolliding rows move and are restored per D6; a chained merge must be reversed newest first (`SURVIVOR_MERGED`); A's oldest-batch lookup includes B's reassigned batch with its original MRP, and reversal restores ownership to B _(2026-11-28: 14 tests over MergeService.test.ts and MergeService.reverse.test.ts, the reversal half split out to stay under 300 lines)_
- [x] T043 [P] [US2] Write tests in `desktop/tests/integration/barcodeLookup.test.ts`: one code on two variants returns both and logs one `duplicate_barcode` exception (not one per scan); after B is merged into A and A into C, B's retained code returns C (the survivor rule follows every merge) _(2026-11-28: 4 tests; one open issue per code, found by kind and detail = the code, so a resolved issue can be raised again)_

### Implementation

- [x] T044 [P] [US2] Implement `core/src/search/likelyDuplicates.ts` to pass T041 _(2026-11-28: passes T041)_
- [x] T045 [P] [US2] Implement `desktop/src/main/repositories/BarcodeRepository.ts`, `SearchNameRepository.ts`, `ExceptionRepository.ts` _(2026-11-28: all three built, tested through barcodeLookup, mergeLogAndIssues and variantCodesCommands; a merge's code and name moves live in VariantCodesRepository)_
- [x] T046 [US2] Implement `desktop/src/main/services/merge/MergeService.ts` and `desktop/src/main/repositories/MergeRepository.ts` (one transaction per merge or reversal) to pass T042 _(2026-11-28: passes T042; the reversal lives in `reverseMerge.ts` and the shared stock move in `moveLoggedStock.ts`. Barcode and name moves are in `VariantCodesRepository`, which T045 can fold into its two repositories)_
- [x] T047 [US2] Implement `items.search`, `items.lookupBarcode`, `items.checkDuplicates`, `items.merge`, `items.merge.reverse`, `items.merge.list`, `exceptions.list`, `exceptions.resolve`, `variants.setBarcodes`, `variants.setSearchNames` in `desktop/src/main/ipc/handlers.ts` with schemas in `core/src/commands.ts`; make the item history and stock views follow `merged_into_id` _(2026-11-28: all 10 commands built and tested; 2026-11-29 T094–T096 built `ItemHistoryService` and `items.history` following `merged_into_id`; verified 2026-12-29)_
- [x] T048 [US2] Update `item_sales_stat` inside the bill-save and cancel transactions in `desktop/src/main/services/BillingService.ts`; add `rebuildItemSalesStats` with a test that the rebuilt table equals the incremental one _(2026-11-28: 5 tests in tests/integration/itemSalesStats.test.ts; a save adds, a cancel recomputes the bill's items from posted bills of the last 90 days, and the rebuild runs at each start so old sales age out)_
- [ ] T049 [P] [US2] Build `desktop/src/renderer/features/items/ItemNamesPanel/` (search names with language and kind; barcodes with source; "shared with" warning) _(2026-11-28: built and tested (ItemNamesPanel.test.tsx, 3 tests), opened by "Names and codes" on an item row; families.get now returns barcodes and searchNames as the contract says. New rows default to Hinglish alias and "On the pack"; there is no picker yet to change a row's language, kind or source. Not ticked: that picker, and light and dark not checked by eye)_
- [ ] T050 [P] [US2] Show likely duplicates in `FamilyForm/` before save (list with the reason, "Save anyway" and "Open existing") _(2026-11-28: built and tested (FamilyForm.duplicates.test.tsx, 4 tests); "Open existing" closes the form and filters the Items list to that item. Not ticked: light and dark not checked by eye)_
- [ ] T051 [P] [US2] Build `desktop/src/renderer/features/items/MergeDialog/` (pick survivor, preview stock and history moved, reason required; merge log list with "Reverse" until the window closes and the days left) _(2026-11-28: MergeDialog (#203) and the merge log with Reverse and the days left built and tested. Not ticked: light and dark not checked by eye)_
- [ ] T052 [P] [US2] Build `desktop/src/renderer/features/items/DataIssues/` (open and resolved, resolve with a note) and the barcode chooser dialog in billing _(2026-11-28: DataIssues (#205) and the barcode chooser on the bill built and tested. Not ticked: light and dark not checked by eye)_
- [ ] T053 [US2] Write the e2e spec `desktop/tests/e2e/searchMerge.spec.ts` for quickstart scenario 2; measure SC-002 (50-search trial, 95% found) and SC-006 _(2026-11-28: tests/e2e/searchMerge.spec.ts covers steps 1, 2, 4 and 5 (searches found on screen in 20 to 24 ms; SC-006 checked in the database: B's bill line unchanged, both items active after the reversal, log merge then reverse). Not ticked: step 3 is covered by FamilyForm.duplicates and mergeCommands tests, not this e2e; SC-002's 50-search trial (95% found) needs a person; there is no item history view to show B's bills under A (spec issue, see T047))_

**Checkpoint**: US1 and US2 work; quickstart 2 passes.

---

## Phase 5: User Story 3 - Bill tinted paint (M4, 1 to 14 Feb; P1)

**Goal**: Shades, formulas, colorants in ml, tinting charge or shade price, custom shades, repeat shades, non-returnable lines.

**Independent Test**: quickstart scenario 3.

### Tests first

- [x] T054 [P] [US3] Write tests in `core/tests/tinting/resolveTintFormula.test.ts`: picks the base variant for product, base type and pack; returns the current formula; `NO_FORMULA` when none; `NOT_A_BASE` for a non-base variant _(2026-11-28: resolveTintFormula, tintPricing and tintCost tests pass, 11 in all; the colorant cost is rounded once through money.ts sumQtyRatesRounded)_
- [x] T055 [P] [US3] Write tests in `core/tests/tinting/tintPricing.test.ts` and `tintCost.test.ts`: ₹1,450.00 + ₹60.00 = ₹1,510.00; a shade price ₹1,550.00 wins and adds no charge; cost = base purchase price + colorant price per ml x ml, rounded half up once (Blue at ₹2.40 per ml x 12.5 ml = ₹30.00) _(2026-11-28: resolveTintFormula, tintPricing and tintCost tests pass, 11 in all; the colorant cost is rounded once through money.ts sumQtyRatesRounded)_
- [x] T056 [P] [US3] Write tests in `desktop/tests/integration/tintedBill.test.ts` (bill-writing, before code): one transaction writes the base line with `tint_formula_id`, `tint_charge_paise`, `cost_paise`, `is_returnable` 0, one `bill_line_tint` row per colorant, one `sale` movement for the base and one per colorant; retry with the same `clientBillId` writes nothing new; base out of stock still saves and is listed in `negativeStockItems`; an ordinary sale using a superseded formula gives `FORMULA_NOT_CURRENT`; a current formula for a different base gives `FORMULA_BASE_MISMATCH` with no writes; a repeat using a saved `sourceBillLineId` after supersession uses the original formula ID and colorant snapshots for the new bill and movements; a repeat with a different base gives `FORMULA_BASE_MISMATCH`, and an invalid source gives `INVALID_TINT_REPEAT_SOURCE`, both with no writes After the base and a colorant are merged into survivors, a repeat on the survivor base succeeds and posts the colorant movement on the colorant's survivor. _(2026-11-28: tests/integration/tintedBill.test.ts, 9 tests; the tint work lives in BillingService/tintedLines.ts and tintedMovements.ts, called inside the one bill transaction)_
- [x] T057 [P] [US3] Write tests in `desktop/tests/integration/cancelByMovement.test.ts`: cancelling a tinted bill writes one `sale_cancel` per `sale` movement (base and colorants), so stock returns exactly; a 001 bill still cancels as before _(2026-11-28: cancelByMovement.test.ts, 2 tests; every 001 cancel test passes unchanged)_
- [x] T058 [P] [US3] Write tests in `desktop/src/main/services/tinting/TintService.test.ts`: saving a changed formula already used on a bill creates version 2 and leaves version 1's row unchanged; the current formula is version 2 because it is the highest; the trigger rejects a direct UPDATE of a used formula line; custom shade needs a customer or site label (`LABEL_REQUIRED`); repeat list for "sharma" matches "Sharma" newest first and includes `sourceBillLineId` for billed shades _(2026-11-28: TintService.test.ts, TintService.resolve.test.ts, tintedBill.test.ts (the used-formula trigger) and tintRepeat.test.ts)_

### Implementation

- [x] T059 [P] [US3] Implement `core/src/tinting/resolveTintFormula.ts`, `tintPricing.ts`, `tintCost.ts` to pass T054 and T055 _(2026-11-28: resolveTintFormula, tintPricing and tintCost tests pass, 11 in all; the colorant cost is rounded once through money.ts sumQtyRatesRounded)_
- [x] T060 [US3] Implement `desktop/src/main/repositories/TintRepository.ts` and `desktop/src/main/services/tinting/TintService.ts` to pass T058 _(2026-11-28: TintService.test.ts, TintService.resolve.test.ts, tintedBill.test.ts (the used-formula trigger) and tintRepeat.test.ts)_
- [x] T061 [US3] Extend `desktop/src/main/services/BillingService.ts` and `desktop/src/main/repositories/BillRepository.ts` for tinted lines to pass T056 _(2026-11-28: tests/integration/tintedBill.test.ts, 9 tests; the tint work lives in BillingService/tintedLines.ts and tintedMovements.ts, called inside the one bill transaction)_
- [x] T062 [US3] Change cancel in `desktop/src/main/services/BillingService.ts` to reverse every `sale` movement of the bill, to pass T057 _(2026-11-28: cancelByMovement.test.ts, 2 tests; every 001 cancel test passes unchanged)_
- [x] T063 [US3] Register `tint.*` commands in `desktop/src/main/ipc/handlers.ts` with schemas in `core/src/commands.ts` _(2026-11-28: seven tint.\* commands in core ITintCommandMap and ipc/tintHandlers.ts; tintCommands.test.ts (2) and a dispatch case each in ipcRegistration.test.ts; bills.save takes tinted lines through its line input (#211))_
- [ ] T064 [P] [US3] Build `desktop/src/renderer/features/billing/TintPicker/` (product, shade search, pack; colorant amounts in a large readable list for the tinter; price breakdown; "No formula for this pack" with "Custom shade") _(2026-11-28: TintPicker (#218) and its custom shade form built and tested; it opens for a base-paint family in the bill search. Not ticked: light and dark not checked by eye)_
- [ ] T065 [P] [US3] Build `desktop/src/renderer/features/billing/RepeatShades/` (shown when a customer name is entered; one tap adds "same as last time") _(2026-11-28: built and tested (NewBillScreen.repeat.test.tsx); listed from 3 letters of the customer name, a tap adds the saved mix at today's price. tint.repeat.list lines now carry the colorant name too. Not ticked: light and dark not checked by eye)_
- [ ] T066 [P] [US3] Build `desktop/src/renderer/features/tinting/ShadeLibrary/` (shades, formula versions, custom shades) and `TintCharges/` (charge per pack size) _(2026-11-28: a Tinting screen (nav, Ctrl+5) with Tint charges (edit and save the charge per pack size) and Shades (find library and custom shades, whose each is); TintingScreen.test.tsx, 3 tests. Not ticked: the formula versions view needs a read command the contract does not have (no command lists a shade's formulas), and light and dark not checked by eye)_
- [ ] T067 [US3] Show "Non-returnable (tinted)" on the bill view and printed bill in `desktop/src/main/services/billHtml.ts` and print the colorant lines under the base line (update `specs/001-shop-os-mvp/contracts/bill-layout.md` with a "Tinted line" section); verify the saved flag and the seeded location for FR-017. The owner-approved reduced-value return is deferred to 003 FR-015 with 005 approvals _(2026-11-28: built: billHtml prints the colorants per can and "Non-returnable (tinted)" under the line, the bill view shows the same with a badge, bills.get returns each tinted line's colorants, bill-layout.md has a "Tinted line" section; is_returnable 0 is tested in tintedBill.test.ts. Not ticked: light and dark not checked by eye, and "the seeded location for FR-017" is unclear)_
- [ ] T068 [US3] Write the e2e spec `desktop/tests/e2e/tinting.spec.ts` for quickstart scenario 3 steps 1 to 5; script step 6 (20 sales, SC-004) as an integration test in `desktop/tests/integration/tintStockAccuracy.test.ts`; time SC-003 _(2026-11-28: tests/e2e/tinting.spec.ts covers steps 1, 3, 4 and 5 (SC-003: 687 ms of screen time from the search to the saved bill; stock checked in the database after the cancel). Step 6 is tests/integration/tintStockAccuracy.test.ts (20 sales of 1 to 3 cans, two shades, a formula change at sale 11, a repeat of an old line, one cancelled bill: base, Blue and Black stock equal the formula totals and the movements). Not ticked: step 2 needs a way to load a shade price (the shade import, US4), step 4's formula change has no screen (only the command), and SC-003 by a person is still to do)_
- [ ] T069 [US3] Record OI-5 (shade-card file format) in `specs/002-items-variants-tinting/research.md` from the owner's real file

**Checkpoint**: US1 to US3 work; quickstart 3 passes.

---

## Phase 6: User Story 4 - Paint class, warranty and serial flags, labels and import (M5, 15 to 21 Feb; P2)

**Goal**: Barcode labels and shelf tags, plus item and shade import with preview. Paint, warranty and serial controls land in T079 during M2.

**Independent Test**: quickstart scenario 4.

### Tests first

- [x] T070 [P] [US4] Write tests in `core/tests/import/itemImportRows.test.ts`: maps columns to family, axes, unit, price, opening quantity, HSN (4, 6 or 8 digits), paint fields; reports missing unit, bad HSN, bad number, missing paint fields with row and column; groups duplicate rows by `findLikelyDuplicates` _(2026-11-28: itemImportRows.test.ts (5) and importDuplicates.test.ts (2). The columns are our own template (Family, Kind, Brand, Category, one per attribute, Unit, Price, Purchase price, Opening stock, HSN, the paint fields); a Tally export maps onto it once OI-3 is checked)_
- [x] T071 [P] [US4] Write tests in `core/tests/import/shadeImportRows.test.ts`: shade code, name, brand, base type, pack, colorant, ml; unknown colorant and non-positive ml reported _(2026-11-28: shadeImportRows.test.ts, 4 tests; a shade with any bad row is left out whole)_
- [ ] T072 [P] [US4] If OD-3 is in-house: write tests in `core/tests/barcode/code128.test.ts` against known encodings (checksum and bar pattern for `ITM-0042` and three more strings from ISO/IEC 15417 examples) _(2026-11-28, in progress: code128.test.ts (6) checks the table's shape, start B and stop, and hand-worked checksums for ITM-0042 (72), A (34) and ITM 0042b (99); the three ISO/IEC 15417 examples are open item OI-7)_
- [x] T073 [P] [US4] Write tests in `desktop/src/main/services/import/ImportService.test.ts`: preview saves nothing; commit refuses `PREVIEW_HAS_ERRORS` unless error rows are excluded; commit is one transaction; running the same file twice finds every row as a duplicate and creates nothing new; shade preview returns the `previewId` used by shade commit _(2026-11-29: items in ImportService.test.ts (ImportService.test.ts, 5 tests: nothing saved by a preview, one transaction, the same file twice creates nothing, PREVIEW_HAS_ERRORS unless error rows are left out, 30-minute expiry, UNSUPPORTED_FORMAT and UNREADABLE_FILE) and shades in ImportService.shades.test.ts (2: an unknown colorant and a missing can listed with nothing saved; the good shade committed and resolvable))_

### Implementation

- [x] T074 [P] [US4] Implement `core/src/import/itemImportRows.ts` and `shadeImportRows.ts` to pass T070 and T071 _(2026-11-28: itemImportRows (#226, with importColumns, itemImportCells, importDuplicates) and shadeImportRows pass T070 and T071)_
- [x] T075 [P] [US4] Implement `core/src/barcode/code128.ts` to pass T072 (or add the approved package under OD-3 and write the same tests against it) _(2026-11-28: in-house, set B, passes code128.test.ts)_
- [ ] T076 [US4] Implement `desktop/src/main/services/import/ImportService.ts` (CSV reader; XLSX reader only if OD-2 approves a package; previews kept in memory for 30 minutes) to pass T073; record the Tally column map in `specs/002-items-variants-tinting/research.md` under OI-3 _(2026-11-29, in progress: item preview and commit done (ImportService.test.ts, 5 tests: nothing saved by a preview, one transaction, the same file twice creates nothing, PREVIEW_HAS_ERRORS unless error rows are left out, 30-minute expiry, UNSUPPORTED_FORMAT and UNREADABLE_FILE); the shade preview and commit done too. Not ticked: the Tally column map waits for a real export (OI-3))_
- [x] T077 [US4] Implement `desktop/src/main/services/labels/LabelService.ts` (HTML for 65-up sheets 38.1 x 21.2 mm and a single label; shelf tag with name, price, unit price per litre or kg from the declared quantity, location tag) rendered through `desktop/src/main/services/electronRenderer.ts`; record the sheet size under OI-6 _(2026-11-29: labelHtml.test.ts (4), LabelService.test.ts (3), core shelfTag.test.ts (4); the sheet layout is recorded under OI-6 as an assumption until the owner's label stock is measured)_
- [x] T078 [US4] Register `import.*` and `labels.*` commands in `desktop/src/main/ipc/handlers.ts` with schemas in `core/src/commands.ts` _(2026-11-29: core IImportLabelCommandMap and ipc/importLabelHandlers.ts; importLabelCommands.test.ts (3) and a dispatch case each; plus import.pickFile, the file dialog the screen needs, not in the contract)_
- [ ] T080 [P] [US4] Build `desktop/src/renderer/features/import/ImportPreview/` (rows OK, errors with row and column, duplicate groups, missing units; confirm button disabled until errors are excluded) _(2026-11-29: built and tested (ImportPreview.test.tsx, 2 tests); Import on the Items screen, items or shades. Not ticked: light and dark not checked by eye)_
- [ ] T081 [P] [US4] Build `desktop/src/renderer/features/labels/LabelPrint/` (pick items, layout, kind; export PDF or print) _(2026-11-29: built and tested (LabelPrint.test.tsx, 2 tests); Labels on the Items screen. Not ticked: light and dark not checked by eye)_
- [ ] T082 [US4] Write the e2e spec `desktop/tests/e2e/importLabels.spec.ts` for quickstart scenario 4; measure SC-005 with a generated 3,000-row file; scan 10 printed labels with a USB scanner (manual, result in `specs/002-items-variants-tinting/research.md`); cover shade-file preview and confirmation in scenario 4 step 5 _(2026-11-29: tests/e2e/importLabels.spec.ts covers steps 2, 3 and 5: SC-005 measured, a 3,000-row preview in 0.6 to 1.1 s and 2,980 saved; 10 barcode labels exported to a PDF; a shade file with 2 bad rows listed with nothing saved, then confirmed. Not ticked: steps 1 and 4 are covered by the FamilyForm paint-field tests (T079), not this e2e, and scanning 10 printed labels with a USB scanner needs a person)_

**Checkpoint**: all four stories work; quickstart 4 passes.

---

## Phase 7: Polish and cross-cutting

- [ ] T083 [P] Check every new screen in System, Light and Dark against `docs/design/design-guidelines.md`'s new-screen checklist (quickstart scenario 5); labels and bills print black on white
- [x] T084 [P] Move every new screen string into `desktop/src/renderer/strings.ts` (Hindi later, feature 014) _(2026-11-29: every 002 screen's text is in `uiText` (shared/text/\*, joined in strings.ts); a search for literal JSX text and labels found none in 002's screens. Three 001 literals remain (the nav's "Main", Settings' "No folder chosen", BillLineRow's "Discount type") for a 001 clean-up)_
- [x] T085 [P] Update `docs/reference/architecture.md` only where this feature deviates (Generic template only, merge by pointer, cancel by movement) with a dated note _(2026-11-29: architecture.md section 6.12, a dated note on the Generic template, merge by pointer and cancel by movement)_
- [x] T086 Update `specs/001-shop-os-mvp/data-model.md` "Target shape" to point to this feature's data model for the item, stock and bill-line columns it added _(2026-11-29: a dated pointer under 001 data-model.md "Target shape" to this feature's data model)_
- [x] T087 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build && pnpm test:e2e`; fix size and naming warnings in new files _(2026-11-29 at #237: pnpm typecheck clean; ESLint clean on all 460 files this stack added (warnings left are in files over their limits before 002); desktop 171 files and 1259 tests, core 366, e2e 10 passed and 1 skipped by design)_
- [x] T101 [P] Dev demo data: `pnpm dev:demo` starts the dev app on its own `shopos-demo.sqlite` and, when it has no items, fills it through the real services (categories, brands, the Apex base, 4 colorants, PVC pipe and wire families, 21 items, barcodes with one shared code, search names, wire by the roll, stock in and a shelf count, one inactive item, tint charges and 3 custom shades, 8 back-dated bills with one cancelled, two tinted, one by the roll and one into negative stock, and an unsaved draft), so every 001 and 002 flow can be walked; walkthrough in `docs/onboarding/demo-walkthrough.md`. Dev only: `SHOPOS_DEMO_DATA=1` is ignored unless the app runs from the dev server _(2026-12-05: `main/app/demoData/`, `scripts/dev-demo.mjs`; `seedDemoShop.test.ts` (4 tests: counts, stock equals the sum of movements, bills oldest first, a second start adds nothing), appConfig and startApp tests; checked in the real app: 37 items, bills C1/26-27/000001 to 000008)_
- [ ] T088 Counter trial from 22 Feb 2027: owner enters the top families and the 30 most-sold shades; record SC-001 to SC-006 results and the top 3 complaints in `specs/002-items-variants-tinting/plan.md`

---

## Phase 8: Owner answers of 2026-11-29 (research "Owner answers, 2026-11-29")

**HSN on each variant (OD-5)**

- [x] T089 [P] Write tests: `families.create`, `families.addVariants` and `variants.update` accept an optional HSN (4, 6 or 8 digits, refused otherwise) stored in `item_variant.hsn_code` and returned on the variant; the item import saves the HSN it reads _(2026-11-29: FamilyService.hsn.test.ts, 4 tests; the reserved 001 column fits, so no migration)_
- [ ] T090 Implement T089 in core `familyCommands.ts`, the family repository and `commitFamilies`; show and edit HSN per variant in `FamilyForm` (light and dark by eye stays open) _(2026-11-29: built; FamilyForm.hsn.test.tsx, 2 tests (HSN sent, a bad one refused before sending). Not ticked: light and dark not checked by eye)_

**Shade import matches brand + shade code (OD-6)**

- [x] T091 [P] Write tests in `ImportService.shades.test.ts`: a shade whose brand and code exist with the same mix is unchanged and skipped; a changed mix saves a new formula version; a new code saves a new shade; the preview counts each ("48 unchanged, 2 new formula versions, 0 new shades") _(2026-11-29: 4 tests in ImportService.shades.test.ts)_
- [ ] T092 Implement T091 in `services/import/shadeImport.ts` and the import preview screen _(2026-11-29: built (shadePlan.ts; the preview line tested in ImportPreview.test.tsx). Not ticked: light and dark not checked by eye)_

**Formula versions and item history (OD-7)**

- [x] T093 Migration: index on `bill_line(variant_id)` _(2026-11-29: migration 0025_bill_line_variant_index (0023 before it was put on main), generated by drizzle-kit; every test database applies it)_
- [x] T094 [P] Write tests: `tint.formulas.list { shadeId }` lists every version per base can, newest first, with its colorants; `items.history { variantId }` lists the item's bill lines, stock adjustments and merges, newest first, including those of variants merged into it (following `merged_into_id`) _(2026-11-29: tests/integration/historyAndVersions.test.ts, 4 tests)_
- [x] T095 Implement T094 (services, commands in core, contract rows) _(2026-11-29: ItemHistoryService (from stock movements, with bill numbers and merge actions; history kinds include opening) and TintService.listFormulas; commands in core's merge and tint command maps)_
- [ ] T096 [P] Build the versions list on the Tinting screen's Shades tab and the history panel on the Items screen (light and dark by eye stays open) _(2026-11-29: built and tested (ShadeLibrary.versions.test.tsx, ItemHistory.test.tsx). Not ticked: light and dark not checked by eye)_

**Daily sales-ranking refresh (OD-8)**

- [x] T097 [P] Write a test: after the shop's business date changes, the first search rebuilds `item_sales_stat` so sales older than 90 days drop out of the ranking _(2026-11-29: SearchService.daily.test.ts, 2 tests; the business date is read in the shop's time zone, taken from the profile when search starts)_
- [x] T098 Implement T097 in `SearchService` (business date in the shop's time zone) _(2026-11-29: SearchService.daily.test.ts, 2 tests; the business date is read in the shop's time zone, taken from the profile when search starts)_

**Add variants to an existing family (OD-10, own PR; not yet confirmed by the owner)**

- [x] T099 [P] Write tests: an Add variants screen on an existing family shows only combinations the family does not have and saves the chosen ones with `families.addVariants` _(2026-11-29: AddVariantsForm.test.tsx, 3 tests, and addVariantsDraft.test.ts, 4 tests)_
- [ ] T100 Build it, reusing the family form's attribute values and preview grid (light and dark by eye stays open) _(2026-11-29: built; opened from an item row's Add variants button, shown only on an item with a family. Not ticked: light and dark not checked by eye)_

The 500-combination cap stays (OD-9).
- [x] T101 Refuse reactivating a merged-away item through `items.update` (the Items screen's Reactivate) with `MERGED`, the rule `variants.setActive` already has, shared in `desktop/src/main/services/mergedItem/` (FR-008, research D6; found by the review of the onboarding guides, 2026-12-05) _(test first: service tests and IT-INV-12)_

**Items list: fewer buttons, more data (owner request 2026-12-06; design: https://claude.ai/artifact/3txGHQHYqjhaGBYsfNEh3a, frame "A")**

Each item row showed eight equal buttons that took most of the row. The same actions stay; only where they sit changes. No command, data or rule changes.

- [ ] T102 Keep **Adjust stock** on each item row and move Edit, Units, Names and codes, History, Add variants (family rows only), Merge and Deactivate or Reactivate into a **⋯** menu (Radix `DropdownMenu`, named "More actions for {item}"); screen, integration and e2e tests choose row actions through the menu (light and dark by eye stays open) _(test first: ItemRowActions.test.tsx)_
- [ ] T103 Put the Items screen's New family, Import, Labels, Data issues and Merge log under one **More** menu beside **Add item**; the chosen tool's dialog is shown outside the menu so it stays open, and the five button wrappers they replace are removed (light and dark by eye stays open) _(test first: ItemsMoreMenu.test.tsx)_

## Dependencies and execution order

```
Phase 1 Setup --> Phase 2 Foundational (M1) --> US1 (M2) --> US2 (M3)
                                                 |
                                                 +--> US3 (M4) --> US4 (M5) --> Polish
```

- US1 is needed by US2 (names and merge act on variants) and US3 (base paints and colorants are families).
- US2 and US3 do not depend on each other after US1; done in that order by one builder.
- US3 requires the T017 paint schema and the T079 FamilyForm controls from M2 (after T036) to create base paint and colorant variants.
- Within each story: tests, then core, then repositories and services, then commands, then screens, then e2e.

## Parallel examples

- Phase 2: T004 to T009 (six test files) together; then T010, T011, T012, T014 together.
- US1: T026, T027, T028, T029 together; then T036 and T037 together.
- US3: T054 to T058 together; then T064, T065, T066 together.

## Implementation strategy

1. MVP slice: Phase 1, Phase 2, US1. The shop can enter variant families and bill from the grid; stop and use it.
2. Add US2 (search and merge), then US3 (tinting); each is used at the counter before the next starts.
3. Finish US4 with labels and import after US3; the paint field controls are already available from M2. Labels and import come when the owner's files (OI-3, OI-5, OI-6) are in hand.
4. One concern per pull request: the stock-movement rebuild (T019) is its own PR.
