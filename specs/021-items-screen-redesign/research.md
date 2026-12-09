# Research: Items screen redesign (spec 021)

Decisions made while planning, each with what was rejected, and the open items that still need a measurement. Code facts were read from `main` at `d2cf8ee` (2026-12-06).

## What exists today

| Need                               | Today                                                                                                         | Where                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Item list                          | `items.list`: flat, paged, filters `includeInactive` and `needsCorrection`; searches `display_name LIKE` only | `ItemRepository.list`                               |
| Needs-correction count             | `countNeedingCorrection()`: active and stock below zero                                                       | `ItemRepository`                                    |
| Search by name, code, alias, typos | In-memory `SearchIndex`, ranked by sales (spec 002 T038), used by `items.search` on the bill                  | `services/search/SearchService.ts`                  |
| Family grid                        | `families.grid` returns core `buildVariantGrid`'s tabs, rows, columns and cells                               | `FamilyService.grid`                                |
| Arrow keys in a grid               | `moveFocusInGrid` skips empty cells (spec 002 research D15)                                                   | `renderer/features/billing/VariantGrid/gridKeys.ts` |
| Edit a family                      | `families.update`, `families.addVariants`, `variants.update`, `variants.setActive`: **one transaction each**  | `FamilyService`                                     |
| Opening stock for new items        | `insertVariants` writes one `opening` movement per item with stock, inside the caller's transaction           | `services/families/familyWrites.ts`                 |
| Add values to an attribute         | `AddVariantsForm` and its draft (`addVariantsDraft.ts`)                                                       | `renderer/features/items/AddVariantsForm/`          |

## Decisions

### D1. A new paged list command, `items.listRows`, instead of grouping in the screen

- **Decision**: a repository query returns one page of rows, each either an item or a family. A family row carries its count, lowest and highest price, total stock and how many of its items need a correction, counted in SQL with `GROUP BY family_id` and filtered by the chosen tile. The flat view uses the same command with `view: "flat"`.
- **Why**: the screen loads 200 rows at a time (`useItems`). Grouping a page of variants in the screen would split a family across pages and give wrong totals: a family of 6 packs whose last 2 fall on page 2 would show 4. NFR-001 allows 50,000 items, so loading all of them is not an option.
- **Rejected**: grouping `items.list` results in the renderer (breaks paging and totals), and loading every item (memory and time at 50,000).

### D2. Search through the existing search index

- **Decision**: with a search term, `items.listRows` takes the ranked matches from `SearchService.search`, which covers names, item codes, search names and 1–2 typos. It keeps the order, applies the tile, and folds the variant matches of one family into that family's row, marking the matched item (`matchedVariantId`) so the screen opens the family at that cell.
- **Why**: the search screen and the Items list then agree ("nal" finds Bib Tap Brass 15mm in both), and FR-ITM-007 is met without a second search implementation.
- **Rejected**: extending the SQL `LIKE` to codes and search names (no typos, no ranking, a second set of rules to keep in step).

### D3. Keep `items.list`; add `items.counts`

- **Decision**: `items.counts` returns the four tile counts in one call. `items.list` stays for its other users: the side menu's count, labels and merge. The side menu's number and the "Needs correction" tile use the same condition (active, stock below zero), and a screen-to-database test checks that they agree (spec FR-023).
- **Rejected**: moving every user of `items.list` to `items.listRows`. That would touch three features for no gain to this one, and it is its own refactor PR if ever wanted.

### D4. One transaction for Edit family: `families.saveEdit`

- **Decision**: a new service method runs in one `db.transaction`. In order, it:
  1. reads the family and checks the input against it (core `diffFamilyEdit`);
  2. updates the family's details;
  3. updates each changed item's price, HSN and active flag;
  4. inserts the new items through `insertVariants` (opening movements included);
  5. refreshes the search index after the commit.

  Any refusal throws, so the transaction rolls back and nothing is saved (spec FR-017). The refusal names its row: `{ code, rowKey, field }`.

- **Why**: calling the four existing commands one after another from the screen could leave half an edit saved, for example new prices without the new size, and the owner would not know which part landed.
- **Rejected**: a renderer "saga" with undo calls (undo of an opening movement would need an opposite movement and leaves records behind), and changing the four existing commands to accept a shared transaction from the screen (IPC has no transactions).

### D5. Kind and unit always read-only in Edit family

- **Decision**: the form shows kind and unit as read-only with the reason. The reason is "items already have stock and bills in pcs" when they do, and "made when the family was created" otherwise. The spec's FR-015 is tightened to match (plan, Complexity Tracking).
- **Why**: no command changes a family's kind or base unit, and changing a unit under existing stock would change what every stock movement and bill line quantity means (constitution I, II).
- **Rejected**: unlocking them when there is no stock and no bill (a new rule and a new write for a rare case; making a new family does the same).

### D6. The grid keys move to `shared/`

- **Decision**: `moveFocusInGrid` moves from `features/billing/VariantGrid/gridKeys.ts` to `renderer/shared/grid/` because the Items grid becomes its second user (CLAUDE.md: shared only when two folders use it). The Items grid adds its own A, Enter and H keys on the cell, not on the window.
- **Rejected**: a copy in the Items folder (two copies drift), and window-level key handlers (they would fire while typing in the search box; spec assumption).

### D7. The view choice in local storage, `shopos.itemsView`

- **Decision**: "By family" (the default) or "Flat list", kept per computer the way spec 019 keeps the side menu (`shopos.sideMenu`), and read with the same try-and-fall-back.
- **Why**: it is a preference of this computer, not shop data; the database holds shop records.
- **Known cost**: the same as spec 019, a one-time reset when spec 018 PR C changes the page's address (018 research O7).

### D8. A family of one item is an item row

A family with one item (every item made by "Add item" is such a family) shows as an ordinary two-line row in both views; only a family with two or more items gets a family row (spec FR-009).

### D9. Mixed units

All items of a family share a base unit in every family made by the app today (the new-family form sets one unit). If an imported family's items differ, the family row shows "mixed units" instead of a total, and core's `familyStockTotal` returns no total for it. A core test covers it.

### D10. Which items count where

| Tile             | Counts                               | Lists                                        |
| ---------------- | ------------------------------------ | -------------------------------------------- |
| All active items | active, not merged                   | the same items, families folded in By family |
| Needs correction | active, stock below zero             | those items (a family row shows only them)   |
| Families         | families with 2 or more active items | family rows only                             |
| Inactive         | inactive, not merged                 | those items                                  |

Merged-away items are inactive with `merged_into_id` set; they appear in no tile, as today.

## Open items

| ID  | Question                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | How it is closed                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| O1  | Today's rows on a 1,366 × 768 screen, the baseline for SC-002                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | **Measured 2026-12-06, before PR 1:** 9 rows fully visible (built app, window content 1,366 × 768, side menu expanded, 60 one-line items; first row at 185 px). Target after PR 2: 12 or more (25% more) |
| O2  | `items.listRows` and `items.counts` with 50,000 items and 3,000 families on an ordinary PC (NFR-001)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A timing test with generated data in PR 1 and PR 3; an index on `(family_id, is_active)` only if the time is over 0.2 s                                                                                  |
| O3  | Does the search index return enough matches for a tile that filters most of them out (for example "Inactive" + "anc")? **Closed in PR 2 (#313, after review):** `SearchService.searchVariants` returns every match, kept if in the tile (`listTileIds`), so the tile filter never runs short. Then `findIdsContaining` adds items whose name, item code or search name contains the text (spec 001 FR-004 substring search: "mm" finds "12mm"). Inactive items are not in the index, so "Inactive" is that step only, still by name, code and search name (FR-007). Only ids are held, and one page of rows is read: SQLite binds at most 32,766 values, and a binding per match failed with "too many SQL variables" at 40,001 items (review of #313) |
