# Tasks: Machine-tinted paint

**Input**: Design documents from `/specs/020-machine-tinted-paint/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/ipc-commands.md](contracts/ipc-commands.md), [quickstart.md](quickstart.md)

**Tests**: Required. Constitution VI and `CLAUDE.md` mandate strict TDD (write failing test first, verify failure, then implement) for `@shopos/core` rules and all bill, stock, and migration writes, plus renderer and Playwright E2E checks for user-facing flows.

**Organization**: Tasks are grouped by milestone and user story so each PR stays single-concern, independently testable, and within the PR size budget.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`US1`–`US6`)
- Exact file paths are relative to the repository root

---

## Phase 1: Setup & Grounding

**Purpose**: Confirm pre-implementation assumptions before touching schema or code.

- [x] T001 Verify `item_variant` code constraints (`variantChecks` in `apps/desktop/src/main/db/itemSchema.ts`) and record OI-5 resolution (`SYS-TINTING` reserved code satisfies `item_variant_code_uq` with no regex CHECK) in `specs/020-machine-tinted-paint/research.md`
- [ ] T002 Confirm OI-3 with shop owner (whether the machine's quoted amount already includes tax in shop practice; does not block M1–M5 no-tax billing, must be answered before feature 008 GST wiring) and log the outcome in `specs/020-machine-tinted-paint/research.md`

---

## Phase 2: Foundational — M1 Core Rules, IPC Contracts & Additive Migration `0026`

**Purpose**: Pure `@shopos/core` validation/calculation rules, shared IPC schemas, additive database migration `0026`, seeded `Tinting` charge item, and `system_key IS NULL` hiding across all item lists.

**⚠️ CRITICAL**: No user story work begins until Phase 2 is complete and green.

### M1 Part 1 — Pure `@shopos/core` rules & IPC schemas (PR 1: `feat/020-m1-core`)

- [ ] T003 [P] Write failing unit tests for shade code normalization (trim, collapse inner spaces, upper-case, 1–20 chars, `INVALID_SHADE_CODE`) and shade name fallback (trim, empty defaults to code, max 60 chars) in `packages/core/tests/tinting/shadeCode.test.ts`
- [ ] T004 [P] Write failing unit tests for machine tint amount validation (integer paise `> 0`, `INVALID_MACHINE_AMOUNT`) and below-plain-price warning flag (tinted can warns when `amountPaise < plainCanPricePaise`; tint only never warns) in `packages/core/tests/tinting/machineAmount.test.ts`
- [ ] T005 [P] Write failing unit tests for machine-tinted line totals (`mulQtyRate` with quantity × machine amount per can), `TINTING_SYSTEM_KEY` (`"tinting"`), `isStocklessVariant` (`systemKey !== null`), `assertMachineTintForVariant` (`MACHINE_TINT_REQUIRED` when a stockless variant lacks `machineTint`), and mutual exclusivity between `tint` (formula) and `machineTint` in `packages/core/tests/tinting/machineTintLine.test.ts`
- [ ] T006 [P] Write failing unit tests for import row selection (`excludeKeys` applied to saveable rows, unknown key rejected with `INVALID_SELECTION`, zero remaining rows rejected with `NOTHING_SELECTED`) in `packages/core/tests/import/importSelection.test.ts`
- [ ] T007 [P] Implement `normaliseShadeCode` and `normaliseShadeName` in `packages/core/src/tinting/shadeCode.ts` (making T003 pass)
- [ ] T008 [P] Implement `validateMachineAmount` and `isBelowPlainPrice` in `packages/core/src/tinting/machineAmount.ts` (making T004 pass)
- [ ] T009 [P] Implement `TINTING_SYSTEM_KEY`, `computeMachineTintLineTotal`, `isStocklessVariant`, `assertExclusiveTintChoice`, and `assertMachineTintForVariant` in `packages/core/src/tinting/machineTintLine.ts` (making T005 pass)
- [ ] T010 [P] Implement `resolveImportSelection` in `packages/core/src/import/importSelection.ts` (making T006 pass)
- [ ] T011 Add error codes `SHADE_EXISTS`, `INVALID_SHADE_CODE`, `INVALID_MACHINE_AMOUNT`, `MACHINE_TINT_REQUIRED`, `INVALID_SELECTION`, and `NOTHING_SELECTED` to `packages/core/src/errors.ts` and export new core modules from `packages/core/src/index.ts`
- [ ] T012 Stage standalone IPC Zod schemas and types for the new commands (`tint.shades.add`, `tint.machine.lastPrice`, `import.preview.rows`) and update existing command schemas/types (`tint.shades.search` optional `brandId`/`lastAmountPaise`/`hasFormula`, `bills.save` `machineTint` exclusive with `tint`, `bills.get` `tintShade`/`isReturnable`, `import.items.preview` / `import.shades.preview` `firstRows`/`rowsTotal`, and `import.items.commit` / `import.shades.commit` `excludeKeys`) in `packages/core/src/tinting/tintCommands.ts`, `packages/core/src/import/importCommands.ts`, and `packages/core/src/types.ts`, with schema tests in `packages/core/tests/tinting/tintCommands.test.ts` and `packages/core/tests/import/importCommands.test.ts`. Do **not** add the 3 new command keys to `tintCommandMap.ts` or `importLabelCommandMap.ts` here (`createTintHandlers` and `createImportLabelHandlers` require every map key to be implemented; register each key with its handler in T033, T037, and T046 so Phase 2 `pnpm typecheck` stays green)

### M1 Part 2 — Additive Schema, Migration `0026`, Seeded `Tinting` Item & List Hiding (PR 2: `feat/020-m1-schema`)

- [ ] T013 Add nullable `systemKey` column (`system_key`) and partial unique index `item_variant_system_key_uq` on `(business_id, system_key) WHERE system_key IS NOT NULL` to `itemVariant` in `apps/desktop/src/main/db/itemSchema.ts`
- [ ] T014 Add 4 nullable machine-tint snapshot columns (`tint_shade_id` FK `tint_shade(id)`, `tint_shade_brand`, `tint_shade_code`, `tint_shade_name`) to `billLine` in `apps/desktop/src/main/db/schema.ts`
- [ ] T015 Seed the hidden `Tinting` family (`kind = 'general'`, `name = 'Tinting'`) and variant (`system_key = 'tinting'`, `item_code = 'SYS-TINTING'`, `display_name = 'Tinting'`, `base_uom = 'pcs'`, `allow_decimal = 0`, `selling_price_paise = 0`, `is_active = 1`) in first-run seed `apps/desktop/src/main/db/seed.ts` (with deterministic helper shared by seed and tests)
- [ ] T016 Generate additive migration `apps/desktop/drizzle/0026_machine_tinted_paint.sql` (and journal/meta snapshot via `pnpm --filter @shopos/desktop db:generate`), then add:
  - `BEFORE INSERT` trigger `bill_line_machine_tint_values` enforcing verbatim rules from `data-model.md`: (a) all 4 shade columns set with non-empty trimmed text or all 4 null, (b) `tint_formula_id is null or tint_shade_id is null`, (c) when `tint_shade_id is not null`, `is_returnable = 0` and `cost_paise is null`
  - Partial unique index `item_variant_system_key_uq` on `item_variant(business_id, system_key) WHERE system_key IS NOT NULL`
  - Idempotent migration `INSERT` of the `Tinting` family and variant matching first-run seed for existing shops
- [ ] T017 Filter out `system_key IS NOT NULL` rows (`system_key IS NULL`) across all item, family, billing search, duplicate-check, data-issue, and import-match reads in `apps/desktop/src/main/repositories/ItemRepository/`, `apps/desktop/src/main/repositories/ItemListRepository/`, `apps/desktop/src/main/repositories/FamilyRepository/`, `apps/desktop/src/main/repositories/FamilyRowRepository/`, `apps/desktop/src/main/repositories/SearchSourceRepository/`, `apps/desktop/src/main/repositories/DuplicateCandidateRepository/`, and `apps/desktop/src/main/services/import/`
- [ ] T018 Write integration tests in `apps/desktop/tests/integration/migrations020.test.ts` verifying: (a) migration `0026` upgrades a pre-020 database leaving every existing bill untouched (SC-005), (b) fresh seed and migrated DB produce identical `Tinting` family/variant rows, (c) `bill_line_machine_tint_values` trigger rejects partial shade snapshots, `tint_formula_id + tint_shade_id` together, `is_returnable = 1` with machine tint, and non-null `cost_paise` with machine tint, (d) `item_variant_system_key_uq` rejects duplicate `system_key` per business, and (e) `Tinting` never appears in item list, family list, billing search, duplicate list, or stock/import lists

**Checkpoint**: `pnpm check:migrations`, `pnpm test`, `pnpm lint`, `pnpm typecheck` all green. Core rules and schema are frozen and ready for billing and UI stories.

---

## Phase 3: User Story 1 — Sell a Machine-Tinted Can (Priority: P1) 🎯 MVP

**Goal**: Counter staff pick a paint base can, choose **Tinted can**, pick a shade, type the machine's total per-can amount (with a gentle warning if below the plain can price), save the bill with non-returnable snapshot + 1 base-can stock deduction (no colorant deduction, no cost), and print the bill showing the brand, shade code, shade name, and "Non-returnable".

**Independent Test**: Save a bill with 2 × 4 L Apex Ultima Base 1 tinted to Asian Paints `7241` Magnolia Mist at ₹1,450/can. Verify bill total ₹2,900, base stock decreases by 2, colorant stock unchanged, `bill_line` stores all 4 shade snapshot columns + `is_returnable = 0` + `cost_paise = null`, and rendered print HTML displays `Asian Paints 7241 — Magnolia Mist` and `Non-returnable`.

### Backend & Print (TDD — PR 3 part 1: `feat/020-m2-machine-billing`)

- [ ] T019 [US1] Write failing integration tests in `apps/desktop/tests/integration/machineTintBill.test.ts` covering: saving a machine-tinted can line (validates shade exists, amount `> 0`, `tint` and `machineTint` mutually exclusive, snapshots shade brand/code/name, sets `is_returnable = 0` and `cost_paise = null`, deducts base can stock only, zero colorant movements, idempotent retry via `requestId`, cancel restores base can stock) and reading back `tintShade` + `isReturnable` from `bills.get`
- [ ] T020 [US1] Write failing unit tests in `apps/desktop/src/main/services/billHtml/billMachineTintLayout.test.ts` asserting printed bill HTML renders machine-tinted lines with brand, shade code, shade name, and "Non-returnable" notice (and leaves plain lines unchanged)
- [ ] T021 [US1] Extend `BillRepository` (`apps/desktop/src/main/repositories/BillRepository/BillRepository.ts`, `BillRepository.types.ts`) to insert and read `tint_shade_id`, `tint_shade_brand`, `tint_shade_code`, `tint_shade_name`, and `is_returnable`, returning `tintShade` and `isReturnable` on `bills.get`
- [ ] T022 [US1] Extend `BillingService` (`apps/desktop/src/main/services/BillingService/`) to validate and price `machineTint` lines using `@shopos/core` (`validateMachineAmount`, `computeMachineTintLineTotal`), resolve shade + brand from `TintRepository`, snapshot shade text onto `bill_line`, mark `isReturnable = false` and `costPaise = null`, and deduct base-can stock only (skipping formula colorant movements)
- [ ] T023 [US1] Update `apps/desktop/src/main/services/billHtml/billHtml.ts` to render `tintShade` (brand, code, name) and "Non-returnable" on machine-tinted lines in print/PDF output

### Frontend — Tint Desk: Tinted Can & Plain Can (PR 4: `feat/020-m3-tint-desk`)

- [ ] T024 [P] [US1] Add Tint desk, shade chooser, and machine amount copy to `apps/desktop/src/renderer/shared/text/` (no hardcoded English in JSX) and `data-testid` constants in `apps/desktop/src/renderer/features/billing/TintDesk/constants.ts`
- [ ] T025 [US1] Build `MachineAmountField` component and tests (`apps/desktop/src/renderer/features/billing/TintDesk/MachineAmountField.tsx`, `MachineAmountField.test.tsx`) enforcing `> ₹0` validation and displaying a non-blocking warning when amount is below plain can price
- [ ] T026 [US1] Build `ShadeChooser` component and tests (`apps/desktop/src/renderer/features/billing/TintDesk/ShadeChooser.tsx`, `ShadeChooser.test.tsx`) with brand filter, search by code or name, and shade selection callback
- [ ] T027 [US1] Extend the draft bill serializer (`packages/core/src/draftBill.ts` — `IDraftLine`, `DraftInputLine`, `evaluateDraft` forwarding `machineTint` alongside `tint`, with unit tests in `packages/core/tests/draftBillTint.test.ts`) and `buildSaveInput` in `apps/desktop/src/renderer/features/billing/NewBillScreen/hooks/useBillSave/useBillSave.ts`; build `TintDesk` component and tests (`apps/desktop/src/renderer/features/billing/TintDesk/TintDesk.tsx`, `TintDesk.test.tsx`) presenting Plain can / Tinted can choices for base paint items, keeping the existing `TintPicker` accessible as "Mix by formula" only when the base has a formula, wiring into `NewBillScreen` (`apps/desktop/src/renderer/features/billing/NewBillScreen/`) and `BillLineRow` / `BillView` (`apps/desktop/src/renderer/features/billing/BillLineRow/`, `BillView/`) so the line summary shows shade + "Non-returnable", and adding an end-to-end screen test in `apps/desktop/src/renderer/features/billing/NewBillScreen/NewBillScreen.tint.test.tsx` starting from the `TintDesk` selection and asserting `machineTint.shadeId` and the quoted `ratePaise` in the `bills.save` payload

**Checkpoint**: US1 works end-to-end (pick base can → Tinted can → pick shade → type amount → save → print → cancel). Plain bills and formula-tinted bills remain unaffected.

---

## Phase 4: User Story 2 — Bill Tint Only on a Customer's Own Can (Priority: P1)

**Goal**: Counter staff bill tinting service on a customer's own paint can using the hidden seeded `Tinting` charge item (`system_key = 'tinting'`), recording shade + non-returnable snapshot with **zero stock movements** on save and cancel, and keeping `Tinting` invisible from every item list.

**Independent Test**: Open New Bill, pick **Tint only**, pick shade `Berger 4P0912 Ivory`, type ₹180, save bill. Verify bill total ₹180, zero rows added to `stock_movement` on save and on cancel, printed bill shows `Tinting` + `Berger 4P0912 — Ivory` + `Non-returnable`, and `Tinting` does not appear in Items or Billing item search.

- [ ] T028 [US2] Write failing integration tests in `apps/desktop/tests/integration/machineTintOnly.test.ts` covering on a fresh seeded shop: resolving `itemId: TINTING_SYSTEM_KEY` (`"tinting"`) server-side via `system_key = 'tinting'` while verifying `Tinting` never appears in item search, saving a tint-only line, asserting exact error code `MACHINE_TINT_REQUIRED` when billing the system item without `machineTint`, zero stock movements on save and on bill cancel, idempotent retry, and `bills.get` + `billHtml` output showing `Tinting` + shade + "Non-returnable"
- [ ] T029 [US2] Add a shared server-side system-key resolver (`findVariantIdBySystemKey(businessId, systemKey)` in `apps/desktop/src/main/repositories/ItemRepository/`) used by both `bills.save` (`itemId === TINTING_SYSTEM_KEY`) and `tint.machine.lastPrice` (`baseVariantId === TINTING_SYSTEM_KEY`, T036), and update `BillingService` + `BillCancelRepository` (`apps/desktop/src/main/services/BillingService/`, `apps/desktop/src/main/repositories/BillCancelRepository/`) to resolve `TINTING_SYSTEM_KEY`, enforce `MACHINE_TINT_REQUIRED` on stockless variants (`isStocklessVariant`), and skip all stock movement writes on both save and cancel
- [ ] T030 [US2] Expose the **Tint only** action directly on `NewBillScreen` and in `TintDesk` (`apps/desktop/src/renderer/features/billing/TintDesk/`, `apps/desktop/src/renderer/features/billing/NewBillScreen/`) using the shared `TINTING_SYSTEM_KEY` (`"tinting"`) for both `bills.save` (`itemId`) and `tint.machine.lastPrice` (`baseVariantId`) without choosing a base can, without querying item search for `Tinting`, and without showing the below-plain warning; cover the fresh-shop Tint only save + last-price path in `apps/desktop/src/renderer/features/billing/TintDesk/TintDesk.tintOnly.test.tsx`

**Checkpoint**: US2 works independently — tint-only bills save, print, and cancel cleanly with zero stock impact and zero leakage of the `Tinting` item into any shop list.

---

## Phase 5: User Story 3 — Add a New Shade at the Counter (Priority: P1)

**Goal**: When a shade code is missing during billing, counter staff add it inline (brand + code + optional name) with `source = 'library'`, normalised code, duplicate protection refusing with `SHADE_EXISTS` (naming the existing shade in error details), and immediate selection onto the bill line.

**Independent Test**: Search for a non-existent code `  ap-8812  ` in `ShadeChooser`, add it under `Asian Paints` with blank name, verify it saves as `AP-8812` with name `AP-8812` and `source = 'library'`, stays selected on the bill line, and adding `ap-8812` again under the same brand fails with exact error code `SHADE_EXISTS` carrying the existing shade without creating a duplicate row.

- [ ] T031 [US3] Write failing service and integration tests for `tint.shades.add` in `apps/desktop/src/main/services/tinting/TintService.addShade.test.ts` and `apps/desktop/tests/integration/tintShadeAdd.test.ts` covering: normalising code via `normaliseShadeCode`, defaulting blank name to code, persisting `source = 'library'`, rejecting a case/space-insensitive duplicate under the same brand with exact error code `SHADE_EXISTS` (and existing `shade` in error details) without creating a duplicate row, allowing the same code under a different brand, and rejecting unknown brand (`NOT_FOUND`) and invalid code (`INVALID_SHADE_CODE`)
- [ ] T032 [US3] Implement `addShade` in `apps/desktop/src/main/repositories/TintRepository/TintRepository.ts` and `apps/desktop/src/main/services/tinting/TintService.ts`
- [ ] T033 [US3] Register and wire `tint.shades.add` across all 5 IPC places: add `"tint.shades.add"` to `ITintCommandMap` and `TINT_COMMAND_NAMES` in `packages/core/src/tinting/tintCommandMap.ts` (using schemas staged in T012), handler in `apps/desktop/src/main/ipc/tintHandlers.ts`, registration in `apps/desktop/src/main/ipc/index.ts`, allow-list in `apps/desktop/src/preload/bridge.ts`, and typed caller in `apps/desktop/src/renderer/shared/api/api.ts` (update `packages/core/tests/commands.test.ts`, `apps/desktop/tests/integration/ipcRegistration.test.ts`, and `apps/desktop/src/renderer/shared/api/api.test.ts`)
- [ ] T034 [US3] Add inline "Add shade" flow inside `ShadeChooser` (`apps/desktop/src/renderer/features/billing/TintDesk/AddShadeInline.tsx`, `ShadeChooser.tsx`) that pre-fills the typed code, calls `tint.shades.add`, auto-selects the saved shade, and on `SHADE_EXISTS` announces the existing shade from error details and lets staff select it, with tests in `apps/desktop/src/renderer/features/billing/TintDesk/AddShadeInline.test.tsx`

**Checkpoint**: US3 works inline during billing without leaving the counter screen, and added shades are immediately searchable everywhere.

---

## Phase 6: User Story 4 — Remember the Last Machine Price (Priority: P1)

**Goal**: Selecting a shade + base can (or shade + Tint only) pre-fills the last non-cancelled machine amount for that exact pair, shows a hint ("Last charged ₹X on DD MMM"), ignores cancelled bills, never alters `tint_shade_price`, and meets the 100k bill-line performance budget (OI-4).

**Independent Test**: Save a bill for `Apex Ultima 4 L + Asian Paints 7241` at ₹1,450; save a second bill at ₹1,500 and cancel it. Query `tint.machine.lastPrice` and open TintDesk for the same pair — verify it suggests ₹1,450 (not ₹1,500), allows overriding to ₹1,480, and does not write to `tint_shade_price`.

- [ ] T035 [US4] Write failing repository, service, and integration tests for `tint.machine.lastPrice` (including fresh-shop lookup with `baseVariantId: TINTING_SYSTEM_KEY` after a Tint only bill while confirming `Tinting` stays hidden from item search) and updated `tint.shades.search` (returning shades with no formula, optional `brandId` filter, `lastAmountPaise`, `hasFormula`) in `apps/desktop/src/main/repositories/TintRepository/TintRepository.lastPrice.test.ts` and `apps/desktop/tests/integration/tintLastPrice.test.ts`
- [ ] T036 [US4] Implement `findLastMachinePrice(businessId, shadeId, variantId)` (latest non-cancelled `bill` joined with `bill_line` matching `tint_shade_id` and `variant_id`, reusing the shared `findVariantIdBySystemKey` resolver when `baseVariantId === TINTING_SYSTEM_KEY`) and update `searchShades` (include formula-less shades, optional `brandId`, `lastAmountPaise`, `hasFormula`) in `apps/desktop/src/main/repositories/TintRepository/TintRepository.ts` and `apps/desktop/src/main/services/tinting/TintService.ts`
- [ ] T037 [US4] Register and wire `tint.machine.lastPrice` across all 5 IPC places: add `"tint.machine.lastPrice"` to `ITintCommandMap` and `TINT_COMMAND_NAMES` in `packages/core/src/tinting/tintCommandMap.ts` (using schemas staged in T012), handler in `apps/desktop/src/main/ipc/tintHandlers.ts`, registration in `apps/desktop/src/main/ipc/index.ts`, allow-list in `apps/desktop/src/preload/bridge.ts`, and typed caller in `apps/desktop/src/renderer/shared/api/api.ts` (update `packages/core/tests/commands.test.ts`, `apps/desktop/tests/integration/ipcRegistration.test.ts`, and `apps/desktop/src/renderer/shared/api/api.test.ts`)
- [ ] T038 [US4] Run OI-4 benchmark script (`apps/desktop/scripts/tintLastPrice.timing.ts` or `apps/desktop/tests/integration/tintLastPricePerf.test.ts`) against 100,000 `bill_line` rows on the local Mac; record measured p50/p95 in `specs/020-machine-tinted-paint/research.md` and add an index on `bill_line(tint_shade_id, variant_id)` only if latency exceeds budget
- [ ] T039 [US4] Wire `tint.machine.lastPrice` into `TintDesk` and `MachineAmountField` (`apps/desktop/src/renderer/features/billing/TintDesk/`) so choosing a shade + base variant ID (or `baseVariantId: TINTING_SYSTEM_KEY` for Tint only) pre-fills the last amount and displays the date hint without overwriting an amount the staff already typed, with tests in `apps/desktop/src/renderer/features/billing/TintDesk/TintDesk.lastPrice.test.tsx`
- [ ] T040 [US4] Add Playwright E2E coverage for US1–US4 (plain can, machine-tinted can with below-plain warning, inline new shade, last-price pre-fill ignoring cancelled bills, tint only with zero stock movement, and print HTML check) in `apps/desktop/tests/e2e/machineTint.spec.ts`

**Checkpoint**: All P1 billing stories (US1–US4) are complete, verified by unit, integration, and E2E tests.

---

## Phase 7: User Story 5 — Browse and Add Shades in the Shades Tab (Priority: P2)

**Goal**: The Tinting → Shades tab works cleanly for machine-tint shops: filter by brand, search by code or name, see last machine price, add a new shade via `tint.shades.add`, and hide formula-only columns/versions when no shade in the shop has a formula; label the Tint charges tab clearly as the formula flow.

**Independent Test**: Open Tinting → Shades in a shop with formula-less machine shades only; verify formula columns/version links are hidden, filter by brand, search by code/name, add a new shade, and verify last machine price appears after billing that shade. Then test with a shop that has formula shades and verify formula controls appear.

### M4 — Shades Tab (PR 5: `feat/020-m4-shades-tab`)

- [ ] T041 [US5] Write failing renderer tests in `apps/desktop/src/renderer/features/tinting/ShadeLibrary/ShadeLibrary.machine.test.tsx` covering: brand filter dropdown, search by code or name, "Add shade" dialog calling `tint.shades.add`, last machine price column, hiding formula columns/versions when `hasFormula` is false for all shades, and showing formula columns when at least one shade has a formula
- [ ] T042 [US5] Update `ShadeLibrary` (`apps/desktop/src/renderer/features/tinting/ShadeLibrary/ShadeLibrary.tsx`, `components/`, `hooks/`, `constants.ts`) and `apps/desktop/src/renderer/shared/text/` to add brand filter, inline/dialog "Add shade" via `tint.shades.add`, last machine price display, and conditional hiding of formula-only columns/version controls
- [ ] T043 [US5] Label the Tint charges tab clearly as "(formula flow)" in `apps/desktop/src/renderer/features/tinting/TintingScreen/TintingScreen.tsx` and update `TintingScreen.test.tsx`

**Checkpoint**: US5 is independently functional and clean for both formula-less machine-tint shops and formula-enabled shops.

---

## Phase 8: User Story 6 — Pick Which Rows to Save in an Import (Priority: P2)

**Goal**: Item and shade import previews display every row with status chips (Ready / Possible duplicate / Skipped / Needs a fix) and checkboxes: Ready rows start ticked, Possible duplicate rows start unticked, Skipped/Error rows cannot be ticked, Select all / Clear all act on the whole file across pages, and Save commits only the ticked rows via `excludeKeys`.

**Independent Test**: Preview a 15-row item sheet containing Ready rows, a Possible duplicate, a Skipped row, and an Error row; untick 1 Ready row, tick 1 Possible duplicate, check the Save button count matches ticked rows, commit, and verify only the ticked rows were inserted into SQLite. Also verify a 300-row sheet pages via `import.preview.rows` and "Select all" / "Clear all" apply to all 300 rows (SC-006).

### M5 — Selectable Import Preview (PR 6: `feat/020-m5-import-selection`)

- [ ] T044 [US6] Write failing backend tests in `apps/desktop/src/main/services/import/ImportService.selection.test.ts` and `apps/desktop/tests/integration/importSelectionCommands.test.ts` covering: `firstRows` and `rowsTotal` returned by `import.items.preview` and `import.shades.preview`; paged `import.preview.rows` (`offset`, `limit`); `excludeKeys` on `import.items.commit` and `import.shades.commit` saving only non-excluded saveable rows; rejecting unknown keys (`INVALID_SELECTION`); rejecting empty selection (`NOTHING_SELECTED`); and 300-row paging consistency (SC-006)
- [ ] T045 [US6] Extend `PreviewStore` (`apps/desktop/src/main/services/import/PreviewStore.ts`), `itemPreview.ts`, `shadeImport.ts`, and `ImportService.ts` to assign stable row `key`s, expose `firstRows` + `rowsTotal` on preview, implement `getPreviewRows(previewId, offset, limit)`, and apply `resolveImportSelection` (`@shopos/core`) with `excludeKeys` during item and shade commits
- [ ] T046 [US6] Register and wire `import.preview.rows` and `excludeKeys` across all 5 IPC places: add `"import.preview.rows"` to `IImportLabelCommandMap` and `IMPORT_LABEL_COMMAND_NAMES` in `packages/core/src/import/importLabelCommandMap.ts` (using schemas staged in T012), handler in `apps/desktop/src/main/ipc/importLabelHandlers.ts`, registration in `apps/desktop/src/main/ipc/index.ts`, allow-list in `apps/desktop/src/preload/bridge.ts`, and typed caller in `apps/desktop/src/renderer/shared/api/api.ts` (update `packages/core/tests/commands.test.ts`, `ipcRegistration.test.ts`, and `api.test.ts`)
- [ ] T047 [US6] Write failing renderer tests in `apps/desktop/src/renderer/features/import/ImportPreview/PreviewTable.test.tsx` covering: status chips (Ready / Possible duplicate / Skipped / Needs a fix), default checked state (Ready ticked, Possible duplicate unticked, Skipped & Error disabled), individual row toggle, whole-file Select all / Clear all across pages (`import.preview.rows`), live ticked count on Save button, disabled Save when 0 rows ticked, and passing `excludeKeys` on commit
- [ ] T048 [US6] Build `PreviewTable` and selection hook (`apps/desktop/src/renderer/features/import/ImportPreview/components/PreviewTable.tsx`, `hooks/usePreviewSelection.ts`, `ImportPreview.tsx`, `constants.ts`, and `apps/desktop/src/renderer/shared/text/`) using Radix Checkbox/Badge/Button tokens only (no inline styles)
- [ ] T049 [US6] Add Playwright E2E test for selectable item & shade import preview (multi-status rows, untick/tick, whole-file clear/select, and DB verification of committed rows) in `apps/desktop/tests/e2e/importSelection.spec.ts`

**Checkpoint**: US6 works end-to-end for both item and shade imports, including paged large files (SC-006).

---

## Phase 9: Polish, Docs & Cross-Cutting Verification — M6 (PR 7: `docs/020-polish`)

**Purpose**: Update onboarding/demo docs, align cross-spec wording, verify Light & Dark themes, and run the complete quickstart & CI gate suite.

- [ ] T050 [P] Update demo seed and walkthrough (`apps/desktop/scripts/dev-demo.mjs`, `docs/onboarding/demo-walkthrough.md`, `docs/onboarding/architecture-walkthrough.md`) to include machine-tinted paint and tint-only flows
- [ ] T051 [P] Align cross-spec wording in `specs/003-advanced-billing/` and `specs/006-quotations-estimates/` (referencing `system_key` charge items and non-returnable machine-tinted lines per research D4 & D10) and update `specs/README.md` status for `020-machine-tinted-paint`
- [ ] T052 Verify Light and Dark themes on TintDesk, ShadeChooser, MachineAmountField, ShadeLibrary, and ImportPreview `PreviewTable` (zero contrast issues, zero inline `style`, Radix tokens only) and extend `apps/desktop/tests/e2e/theme.spec.ts` if needed
- [ ] T053 Walk through all 6 scenarios + regression check in `specs/020-machine-tinted-paint/quickstart.md` and run full verification gate: `pnpm check:migrations`, `pnpm lint` (0 new warnings), `pnpm typecheck`, `pnpm format:check`, `pnpm test:coverage`, `pnpm build`, and `pnpm test:e2e`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — OI-5 is resolved (T001); OI-3 (T002) is an owner question that does not block M1–M5 no-tax billing.
- **Phase 2 (Foundational — M1)**: Depends on Phase 1. Blocks all user stories (Phases 3–8).
  - M1 Part 1 (`T003–T012`, `@shopos/core`) precedes M1 Part 2 (`T013–T018`, schema & migration `0026`) only where core helpers are imported, though schema design can proceed once contracts (`T012`) are settled.
- **Phase 3 (US1)**, **Phase 4 (US2)**, **Phase 5 (US3)**, **Phase 6 (US4)**: Depend on Phase 2.
  - Backend tasks for US1–US4 (`T019–T023`, `T028–T029`, `T031–T033`, `T035–T038`) can land together in M2 (`feat/020-m2-machine-billing`) or split into billing (`US1+US2`) and shade/last-price (`US3+US4`) PRs to stay ≤ 400 lines per PR.
  - Frontend Tint desk (`T024–T027`, `T030`, `T034`, `T039–T040`) lands in M3 (`feat/020-m3-tint-desk`) after M2 IPC handlers exist.
- **Phase 7 (US5 — M4 Shades Tab)**: Depends on Phase 5 (`tint.shades.add`) and Phase 6 (`tint.shades.search` `brandId`/`lastAmountPaise`/`hasFormula`). Independent of Phase 3–4 billing UI.
- **Phase 8 (US6 — M5 Selectable Import Preview)**: Depends ONLY on Phase 2 (`T006`, `T010`, `T012`, `T017`). Can be developed completely in parallel with Phases 3–7!
- **Phase 9 (Polish — M6)**: Depends on Phases 3–8 completion.

### Parallel Opportunities

- **Within Phase 2 (M1 Part 1)**: `T003`, `T004`, `T005`, `T006` (all 4 core test files) run in parallel; `T007`, `T008`, `T009`, `T010` (all 4 core modules) run in parallel.
- **Across Stories after Phase 2**: US6 (`Phase 8`, Import Preview) touches completely disjoint files from US1–US5 (`billing` + `tinting`) and can run in parallel.
- **Within Phase 9 (M6)**: `T050` (docs/demo) and `T051` (spec alignment) touch disjoint files and run in parallel.

---

## Implementation Strategy (Single-Concern PR Plan)

1. **PR 0 (`docs/020-tasks`)**: This `tasks.md` + OI-5 resolution in `research.md`.
2. **PR 1 (`feat/020-m1-core`)**: `T003–T012` — pure `@shopos/core` rules, error codes, and IPC Zod contracts.
3. **PR 2 (`feat/020-m1-schema`)**: `T013–T018` — migration `0026`, `Tinting` seed/migration parity, `system_key IS NULL` hiding across lists, `migrations020.test.ts`.
4. **PR 3 (`feat/020-m2-billing-shades`)**: `T019–T023`, `T028–T029`, `T031–T033`, `T035–T038` — backend billing, stockless skip, `tint.shades.add`, `tint.machine.lastPrice`, `billHtml.ts`, OI-4 100k benchmark (split into 3a billing + 3b shades/last-price if diff > 400 lines).
5. **PR 4 (`feat/020-m3-tint-desk`)**: `T024–T027`, `T030`, `T034`, `T039–T040` — `TintDesk`, `ShadeChooser`, `AddShadeInline`, `MachineAmountField`, `machineTint.spec.ts` E2E.
6. **PR 5 (`feat/020-m4-shades-tab`)**: `T041–T043` — `ShadeLibrary` brand filter, add shade, last price, conditional formula UI.
7. **PR 6 (`feat/020-m5-import-selection`)**: `T044–T049` — `import.preview.rows`, `excludeKeys` commit, `PreviewTable`, `importSelection.spec.ts` E2E.
8. **PR 7 (`docs/020-m6-polish`)**: `T050–T053` — onboarding/demo docs, 003/006 alignment, theme check, `specs/README.md`, full verification.
