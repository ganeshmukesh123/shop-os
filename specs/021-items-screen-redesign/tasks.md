# Tasks: Items screen redesign (spec 021)

**Input**: `specs/021-items-screen-redesign/` (spec.md, plan.md, research.md, data-model.md, contracts/, quickstart.md)

**Tests**: required. Constitution VI and the plan ask for tests first on core and on `families.saveEdit` (it writes prices and stock); every other task writes its test before its code too. Tests find elements by `data-testid` from each component's `constants.ts` (#305); role queries only in accessibility checks.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4 from spec.md
- Paths: `core/` = `packages/core/src/`, `main/` = `apps/desktop/src/main/`, `renderer/` = `apps/desktop/src/renderer/`, `tests/` = `apps/desktop/tests/`

## PRs

```
PR 0 docs(021): spec, plan, research, tasks        (this branch)
PR 1 feat(021): count tiles             T001-T010   US1
PR 2 feat(021): two-line rows + search  T011-T020   US2
PR 3 feat(021): family rows and grid    T021-T034   US3
PR 4 feat(021): families.saveEdit       T035-T042   US4 (core + main)
PR 5 feat(021): Edit family form        T043-T053   US4 (renderer)
Polish in each PR's last task, and T054-T057 with PR 5
```

Each PR leaves the app working and updates `docs/onboarding/` for the flow it changes (`docs/onboarding/README.md` rules).

---

## Phase 1: Setup

No package, no schema change and no migration (plan, data-model). Nothing to set up beyond the branch for each PR, cut from `main`.

## Phase 2: Foundational

None blocks all stories: each new command is added in the PR that first needs it. `items.listRows` (PR 2) is extended, not replaced, in PR 3.

---

## Phase 3: User Story 1 - See what needs attention at a glance (P1) MVP, PR 1

**Goal**: four tiles with counts replace the two checkboxes and filter the list (FR-001 to FR-004).

**Independent test**: on the demo shop, each tile's count equals the number of rows it shows; selling Putty Knife below zero raises "Needs correction" and the side menu's count to the same number.

- [ ] T001 [P] [US1] Write `ItemListRepository.test.ts` first in `main/repositories/ItemListRepository/` (in-memory `createTestDb`): `countTiles()` returns `{ allActive, needsCorrection, families, inactive }` by research D10: active and not merged; active with `stock_milli < 0`; families with 2 or more active items; inactive and not merged (an item with `merged_into_id` set counts in none). Build data with named helpers: 3 active items, 1 at -1 pcs, 1 inactive, 1 merged, a family of 3 → `{ allActive: 3, needsCorrection: 1, families: 1, inactive: 1 }`. Every query filters by the context's `business_id` and `shop_id`
- [ ] T002 [US1] Implement `ItemListRepository.countTiles()` in `main/repositories/ItemListRepository/ItemListRepository.ts` (Drizzle, one `select` per count or one with `sum(case ...)`; `index.ts`)
- [ ] T003 [P] [US1] Add the Zod schema `itemsCountsInput = z.object({})` and the type `IItemCounts` in `core/catalogue/itemListCommands.ts`; register `"items.counts": [ItemsCountsInput, IItemCounts]` in `core/commands.ts` (the `CommandMap` and `COMMAND_NAMES`, which feeds the preload bridge's allow-list)
- [ ] T004 [US1] Write `ItemListService.test.ts` first in `main/services/itemList/`, then implement `ItemListService.counts()` in `ItemListService.ts` (repository call only; `index.ts`); wire the service in the services container where `InventoryService` is built
- [ ] T005 [US1] Add the `"items.counts"` handler in `main/ipc/handlers.ts` beside `items.list` with `cmd<"items.counts">(itemsCountsInput, ...)`; add an IPC test case in the existing handler tests that an unknown field is refused with `INVALID_FIELD`
- [ ] T006 [P] [US1] Add tile words to `renderer/shared/text/strings.ts` under `uiText.items.tiles` ("All active items", "Needs correction", "Families", "Inactive") (contracts/items-screen.md, Words)
- [ ] T007 [US1] Write `ItemTiles.test.tsx` first in `renderer/features/inventory/ItemsScreen/components/ItemTiles/`: 4 tiles with their counts; the chosen one has `aria-pressed="true"` and a different variant, the others `false`; clicking or Enter on "Inactive" calls `onChoose("inactive")`; count 0 still shows "0". Test ids `ITEM_TILES_TEST_IDS.tileButton` in `constants.ts`. Then implement `ItemTiles.tsx` (pure; props `counts`, `chosenTile`, `onChoose` in `types.ts` as `IItemTilesProps`; Radix `Grid columns="4"` wrapping to 2 at tablet width; `Button` per tile)
- [ ] T008 [US1] Write `useItemCounts.test.ts` first, then implement `renderer/features/inventory/hooks/useItemCounts/useItemCounts.ts` (calls `items.counts`; `reload()`; same shape as `useItems`)
- [ ] T009 [US1] In `ItemsScreen.tsx` replace the "Show inactive" and "Needs correction" checkboxes with `ItemTiles`; the chosen tile maps to today's `items.list` filter (`allActive` → none; `needsCorrection` → `needsCorrection: true`; `inactive` → `includeInactive: true` then shown inactive only; `families` → all active until PR 3, recorded in the PR's "Not in this PR"); every reload of the list also reloads counts (FR-003). Update `ItemsScreen.test.tsx` and `tests/e2e/inventory.spec.ts` from checkboxes to tiles first
- [ ] T010 [US1] Add a screen-to-database case in `tests/renderer/integration/inventoryScreens.test.tsx` (`installRealShopos`): sell an item below zero, open Items: the "Needs correction" tile shows 1 and the side menu shows 1 (FR-023, research D3); reactivate the inactive item from ⋯: "Inactive" drops by 1 and "All active items" rises by 1. Update `docs/onboarding/demo-walkthrough.md` section 4 rows "Needs correction" and "Inactive" (tiles, not boxes) and `docs/onboarding/architecture-walkthrough.md` (the `items.counts` command); run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build && pnpm test:e2e`, `pnpm pr:size`; screenshots in Light and Dark

---

## Phase 4: User Story 2 - Read more items on one screen (P1), PR 2

**Goal**: two-line rows and one search box that finds name, code and search names (FR-005 to FR-007).

**Independent test**: search an item code, then "nal": the first finds the item, the second finds Bib Tap Brass 15mm; every row shows name, then code · unit.

- [ ] T011 [US2] Before any code, measure research O1: rows visible on the Items screen at 1,366 × 768 with the side menu expanded in the built demo app; record the number in `research.md` O1
- [ ] T012 [P] [US2] Extend `ItemListRepository.test.ts` first: `listItemRows({ tile, limit, offset })` returns item rows with `id, name, itemCode, unit, pricePaise, stockMilli, isActive, needsCorrection, familyId` (data-model ItemListRow, item kind) for each tile, ordered by name ignoring case, paged, with `total`; and `listItemRowsByIds(ids, tile)` keeps the given order and drops ids outside the tile
- [ ] T013 [US2] Implement both methods in `ItemListRepository.ts`; keep the file under 200 lines (split a `itemListRows.ts` mapper if needed)
- [ ] T014 [P] [US2] Add `itemsListRowsInput` to `core/catalogue/itemListCommands.ts`, quoting contracts/ipc-commands.md: `tile` one of `"allActive" | "needsCorrection" | "families" | "inactive"`, `view` one of `"byFamily" | "flat"`, `query` optional "query over 80 characters" refused, `limit` "outside 1 to 500" refused, `offset` ≥ 0; types `IItemListRow` (a union on `kind`) and `IItemListPage { rows, total }`; register `"items.listRows"` in `core/commands.ts`. Core test for the schema's limits in `packages/core/tests/`
- [ ] T015 [US2] Write `ItemListService.test.ts` cases first, then implement `ItemListService.listRows()` for `view: "flat"`: no query → repository page; with a query → `SearchService.search(query)` ranked ids, then `listItemRowsByIds` with the tile, then the page (research D2). Case: "nal" finds Bib Tap Brass 15mm by its search name; an item code finds its item; "Inactive" + a query returns only inactive matches (closes research O3: record whether one page of matches was enough)
- [ ] T016 [US2] Add the `"items.listRows"` handler in `main/ipc/handlers.ts`; IPC test: `limit: 0` refused with `INVALID_FIELD`
- [ ] T017 [US2] Write `useItemRows.test.ts` first, then implement `renderer/features/inventory/hooks/useItemRows/useItemRows.ts` (`tile`, `view`, `query`; 200 rows; `reload()`); `ItemsScreen` moves from `useItems` to it. `useItems` stays for its other users
- [ ] T018 [US2] Write `ItemRow.test.tsx` first in `renderer/features/inventory/ItemsScreen/components/ItemList/components/ItemRow/`: line 1 the name; line 2 "ANC-6A · pcs"; a row below zero adds "Needs correction: stock below zero", an inactive row "Inactive" (words, not colour alone); price via the shared money format; stock via the shared quantity format with unit; Adjust stock and the existing `ItemRowActions` ⋯ kept (FR-006). Test ids `row`, `nameText`, `detailText`, `priceText`, `stockText`. Then implement `ItemRow.tsx`, and `ItemList.tsx` (table head Item, Price (₹), Stock, actions; empty state unchanged)
- [ ] T019 [US2] Write `ItemListToolbar.test.tsx` first, then implement `ItemListToolbar/` with the search box (placeholder "Search name, code or alias"; `/` focuses it only when no input, textarea or select has focus; spec assumption); add the words to `uiText.items`. `ItemsScreen.tsx` becomes a composition under 120 lines (plan, constitution IX)
- [ ] T020 [US2] Measure rows at 1,366 × 768 again (SC-002: at least 25% more than T011's count; record in `research.md` O1); screen-to-database test in `inventoryScreens.test.tsx`: typing a search name finds the item; update `tests/e2e/inventory.spec.ts`; update `docs/onboarding/` (search on Items now uses the search index) and `docs/design/design-guidelines.md` (two-line item row pattern); run the checks of T010

---

## Phase 5: User Story 3 - Work with a family as one row and a grid (P2), PR 3

**Goal**: "By family" (default) folds families of 2 or more items into one row that opens into the grid; keys A, Enter, H; the choice is remembered (FR-008 to FR-012).

**Independent test**: open the PVC Pipe family row, press → then A: Adjust stock opens for the next size; choose Flat list, restart, it opens on Flat list.

- [ ] T021 [P] [US3] Write `familyRowSummary.test.ts` first in `packages/core/tests/`, then implement `describeFamilyRow(axes, itemCount)` and `familyStockTotal(items)` in `core/catalogue/familyRowSummary.ts`: `[{ label: "base paint", valueCount: 3 }, { label: "size", valueCount: 2 }], 6` → `{ axesText: "3 base paints × 2 sizes", itemCount: 6 }` (plural rule from a word list, no hand-built English beyond it); `familyStockTotal` returns `{ stockMilli: 30000, unit: "pcs" }` for one unit and `null` for mixed units (research D9). Export from the core index
- [ ] T022 [US3] Extend `ItemListRepository.test.ts` first: `listFamilyRows({ tile, limit, offset })` returns, by name, item rows for families of one item and family rows (`familyId, name, axes, itemCount, minPricePaise, maxPricePaise, stockMilli, unit, needsCorrectionCount`) for families with 2 or more items in the tile, counted with `GROUP BY family_id` (research D1); `total` counts rows. A family whose 2 items are on page 2 is still one row with both
- [ ] T023 [US3] Implement `listFamilyRows` in `ItemListRepository.ts` (or `familyListRows.ts` beside it, to keep the 200-line limit)
- [ ] T024 [US3] Extend `ItemListService.listRows()` first in its test: `view: "byFamily"` uses `listFamilyRows`; `tile: "families"` returns family rows only whatever the view; with a query, a variant match inside a family returns the family row once with `matchedVariantId` (research D2)
- [ ] T025 [US3] Timing test for research O2 in `main/services/itemList/ItemListService.timing.test.ts`: 50,000 generated items in 3,000 families; `items.counts` and the first `items.listRows` page each under 0.2 s on the CI machine; record the times in `research.md` O2; add an index on `(family_id, is_active)` only if over (that would be a migration: ask the owner first, CLAUDE.md rule 6)
- [ ] T026 [P] [US3] Move `moveFocusInGrid` from `renderer/features/billing/VariantGrid/gridKeys.ts` to `renderer/shared/grid/moveFocusInGrid.ts` with `git mv` and its test; update the billing import; `VariantGrid.test.tsx` passes unchanged (research D6). Its own commit
- [ ] T027 [US3] Write `useItemsView.test.ts` first in `renderer/features/inventory/hooks/useItemsView/`, quoting contracts/items-screen.md Storage: key `shopos.itemsView`, values `byFamily` and `flat`, default `byFamily`; a missing key, any other value and a storage error read as `byFamily`; each change writes; a failed write still changes the view (research D7). Then implement (key constant in `constants.ts`)
- [ ] T028 [US3] Add the view switch "By family" / "Flat list" to `ItemListToolbar` (Radix `SegmentedControl`; test id `viewOption`); test first
- [ ] T029 [US3] Write `FamilyRow.test.tsx` first in `ItemList/components/FamilyRow/`: ▸ button named "Open Apex Exterior Emulsion"; line 2 "Family · 3 base paints × 2 sizes · 6 items" (+ "1 needs correction" when any); price "₹320.00 – ₹1,420.00"; stock "30 pcs" or "mixed units"; "Edit family" button (disabled until PR 5, recorded in "Not in this PR") and ⋯; Enter or the button calls `onToggle`. Then implement
- [ ] T030 [US3] Write `FamilyGrid.test.tsx` first in `ItemList/components/FamilyGrid/`: given a `families.grid` result, rows × columns with tabs for a third attribute; each cell shows price over stock and the words "Inactive" or "Needs correction" when they apply; arrow keys move and skip empty cells (shared `moveFocusInGrid`); A calls `onAdjustStock(variantId)`, Enter `onEdit`, H `onHistory`, all on the cell only, not while typing in search; Esc returns focus to the family row (FR-011, FR-012); test ids `cellButton`, `tab`. Then implement, reusing the bill's `useFamilyGrid` hook (move it to `shared/grid/` in T026's commit if both use it)
- [ ] T031 [US3] Wire it in `ItemList.tsx`: opening a family keeps the search text and the focus in the list; a search with `matchedVariantId` opens that family with the matched cell focused (SC-004); A/Enter/H open the existing Adjust stock, item edit and History dialogs of `ItemRowDialog`
- [ ] T032 [US3] Turn on the "Families" tile filter in `ItemsScreen.tsx` (left for this PR in T009)
- [ ] T033 [US3] Screen-to-database test in `inventoryScreens.test.tsx`: By family shows PVC Pipe as one row; open it, → then A, set stock, save: the movement is written for that cell's item; Flat list shows its 3 items as rows. Playwright in `tests/e2e/families.spec.ts`: choose Flat list, restart on the same data folder, still Flat list
- [ ] T034 [US3] Update `docs/onboarding/demo-walkthrough.md` (open a family, grid keys, view switch), `docs/onboarding/architecture-walkthrough.md` (`items.listRows` grouping, the storage key), `docs/design/design-guidelines.md` (family row and grid on Items; shortcut table: A, H in the Items grid); run the checks of T010; count keystrokes for SC-004 (search to Adjust stock on APX2 4 L, at most 6) and note it in the PR

---

## Phase 6: User Story 4 - Edit a whole family in one form (P2), PR 4 (core and main)

**Goal**: one command saves the family's details, item changes and new items with opening stock together or not at all (FR-014 to FR-019).

**Independent test**: the integration tests of T038 to T041 pass, including a forced failure midway that leaves no row changed.

- [ ] T035 [P] [US4] Write `familyEdit.test.ts` first in `packages/core/tests/`, then implement `diffFamilyEdit(saved, draft)` in `core/catalogue/familyEdit.ts` → `{ familyChanged, priceChanges[{ variantId, wasPaise, nowPaise }], deactivated[], reactivated[], hsnChanges[], newItems[] }` and `describeEditSummary(diff)` → counts for "1 price changed · 1 deactivated · 3 new" (words in the renderer); an unchanged draft gives an empty diff; a price typed back to its old value is no change. Also `unitLockReason({ hasStock, hasBills })` → `"stockAndBills" | "setAtCreation"` (research D5)
- [ ] T036 [P] [US4] Add `familiesSaveEditInput` in `core/catalogue/familyEditCommand.ts`, quoting data-model FamilyEditInput: `familyId` id; `family.name` "1 to 120 characters"; `itemChanges[]` `{ variantId, pricePaise?, hsnCode?, isActive? }` with "price a whole number of paise ≥ 0"; `newValues` `{ [axisKey]: string[] }` (trimmed, non-empty); `newItems[]` `{ axes, pricePaise, openingQtyMilli?, hsnCode? }` with "price required" and "opening stock ≥ 0"; no kind, no unit. Register `"families.saveEdit"` in the family command map `core/catalogue/familyCommandMap.ts` and `COMMAND_NAMES`. Schema test in `packages/core/tests/`
- [ ] T037 [US4] Write `FamilyService.saveEdit.test.ts` first in `main/services/families/` (in-memory database, real repositories), each failing before T042: (a) the design's example: one price 34500 → 36000, one item deactivated, size "10 L" added with 3 new items, APX1 10 L with `openingQtyMilli: 2000`: all saved, exactly one `opening` movement of 2000, stock of existing items unchanged (constitution II)
- [ ] T038 [US4] Add to the same test file: (b) a bill saved before the edit keeps its lines, rates and total line by line (FR-018, SC-005); (c) a new item whose combination exists → `DUPLICATE_SIGNATURE` with `{ rowKey: "base=APX2|size=10 L", field: "axes" }`, and **no** row changed: family name, the price change and the other new items all rolled back (FR-017); (d) a rename to another family's name → `DUPLICATE_NAME`, nothing saved
- [ ] T039 [US4] Add: (e) reactivating a merged item → `MERGED` with its `rowKey`; (f) a variant id from another family → `NOT_FOUND`; (g) decimal opening stock on a no-decimal unit → `INVALID_QUANTITY`; (h) a forced repository failure after the item changes (spy throws) leaves the database as before
- [ ] T040 [US4] Add: (i) after the commit the search index finds the new item by its name, and the renamed family by its new name; (j) an empty edit returns the family unchanged and writes nothing
- [ ] T041 [US4] Handler test: `families.saveEdit` through `main/ipc/familyHandlers.ts` refuses an input with `kind` or `baseUom` (Zod strict object) with `INVALID_FIELD`
- [ ] T042 [US4] Implement `FamilyService.saveEdit()` in `main/services/families/FamilyService.ts` (move the body to `main/services/families/familySaveEdit.ts` to keep both under 200 lines): one `db.transaction`; order of research D4 (check with `diffFamilyEdit`, update family, update items, `insertVariants` for new items with their opening movements); refusals throw `CoreError` carrying `rowKey` and `field`; search refreshed after the commit. Add the handler in `familyHandlers.ts` (the command is documented in this spec's `contracts/ipc-commands.md`, not spec 002's). Run the checks of T010; update `docs/onboarding/code-walkthroughs.md` with the new write path

---

## Phase 7: User Story 4 - Edit family form (P2), PR 5 (renderer)

**Goal**: the Edit family dialog of design G on top of `families.saveEdit` (FR-013 to FR-020).

**Independent test**: quickstart scenarios 9 to 12.

- [ ] T043 [P] [US4] Add the form's words to `uiText.items.editFamily` (contracts/items-screen.md Words: title "Edit family: {name}", lock reasons, "was {price}", summary parts, "will be inactive", "new", discard question, Save changes, Close)
- [ ] T044 [US4] Write `editFamilyDraft.test.ts` first in `renderer/features/items/EditFamilyDialog/`, then implement `editFamilyDraft.ts` (pure): draft from `families.get`; set price, HSN, active; add axis values (reusing `addVariantsDraft`'s combination rules, imported, not copied); "Show combinations" adds new rows needing a price; build the `families.saveEdit` input from `diffFamilyEdit`
- [ ] T045 [US4] Write `useEditFamily.test.ts` first in `EditFamilyDialog/hooks/useEditFamily/`, then implement: loads `families.get`, holds the draft, `isDirty`, `save()` calls `families.saveEdit`; on a refusal keeps the draft and returns `{ code, rowKey, field }` for the row
- [ ] T046 [US4] Write `FamilyDetailsFields.test.tsx` first, then implement `EditFamilyDialog/components/FamilyDetailsFields/`: name, category, brand, paint and safety fields; kind and unit read-only with the reason from `unitLockReason` (FR-015)
- [ ] T047 [US4] Write `FamilyAttributeValues.test.tsx` first, then implement `components/FamilyAttributeValues/`: existing values as read-only badges, a new-values input per attribute, "Show combinations" (FR-014, add-only)
- [ ] T048 [US4] Write `FamilyItemsTable.test.tsx` first, then implement `components/FamilyItemsTable/`: per item Active tick, name, price input with "was ₹345.00" under a changed price, stock read-only, HSN input; unticked shows "will be inactive"; new rows marked "new" with price and opening stock inputs; the refused row shows its error beside its field (FR-016, FR-017)
- [ ] T049 [US4] Write `EditFamilyDialog.test.tsx` first, then implement `EditFamilyDialog.tsx` (composition under 120 lines; Radix `Dialog`): footer summary "1 price changed · 1 deactivated · 3 new"; Save disabled with no change; Esc or Close with changes asks "Discard your changes to {family}?" (FR-020); test ids from contracts/items-screen.md
- [ ] T050 [US4] Enable "Edit family" on `FamilyRow` and in the family ⋯ menu; after a save, reload rows, counts and the open grid
- [ ] T051 [US4] Screen-to-database test `tests/renderer/integration/editFamily.test.tsx` (`installRealShopos`): quickstart scenario 9 by typing in the dialog, then assert the rows (one `opening` movement, new price, inactive flag), and scenario 11 (refusal, nothing written, error on the row)
- [ ] T052 [US4] Playwright `tests/e2e/families.spec.ts`: edit a paint family, save, the grid shows the new size; time it against SC-003 (under 2 minutes for 3 prices and one new size by hand, noted in the PR)
- [ ] T053 [US4] Update `docs/onboarding/demo-walkthrough.md` (Edit family row in section 4), `docs/onboarding/architecture-walkthrough.md` (dialog, hook, command), `docs/design/design-guidelines.md` (edit-many form pattern: "was" value, change summary, discard question)

---

## Phase 8: Polish and cross-cutting (with PR 5)

- [ ] T054 [P] Remove what nothing uses any more: the checkbox words in `uiText` and any `useItems` path only the old Items screen used (search with `grep` first; `useItems` stays if labels, merge or the side menu still use it)
- [ ] T055 [P] Check every new part in Light and Dark and in greyscale: tiles, rows, family row, grid cells, the dialog (SC-006); no status by colour alone; screenshots in PR 5
- [ ] T056 Run all quickstart scenarios 1 to 13 in the built demo app at 1,366 × 768 and 1,024 px wide, side menu expanded and collapsed; record results in `quickstart.md`
- [ ] T057 Run `pnpm lint` (no new warnings), `pnpm typecheck`, `pnpm test:coverage` (new code at least 90%), `pnpm build && pnpm test:e2e`, `pnpm pr:size`; set spec 021 to "Built" in `specs/README.md`

---

## Dependencies

```
US1 (PR 1) --> US2 (PR 2) --> US3 (PR 3) --> US4 form (PR 5)
                                   ^              ^
               US4 core+main (PR 4)+--------------+
```

- PR 2 needs PR 1's `ItemListRepository`, `ItemListService` and screen state.
- PR 3 extends PR 2's `items.listRows` and `ItemList`.
- PR 4 depends only on `main` today: it can be built in parallel with PR 2 and PR 3, and merged before PR 5.
- PR 5 needs PR 3 (the family row it opens from) and PR 4 (the command).

Inside each phase: tests before code; core before repository, service, IPC, hook, component.

## Parallel examples

- PR 1: T001 (repository test), T003 (core schema) and T006 (words) at once.
- PR 3: T021 (core summary) and T026 (move the grid keys) beside T022.
- PR 4: T035 (core diff) and T036 (schema) at once; then T037 to T041 test cases, then T042.
- PR 4 as a whole alongside PR 2 or PR 3, on its own branch.

## Implementation strategy

- **MVP**: PR 1 (US1). The tiles replace the checkboxes and already give a one-click route to items needing a correction (SC-001).
- Then PR 2 (more rows per screen), PR 3 (families), PR 4 and PR 5 (Edit family); each merged after CodeRabbit and CI are green, never merged by Claude.
- Stop after any PR and the app still works; the spec's stories are independent in that order.
