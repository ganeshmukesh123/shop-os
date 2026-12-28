# Implementation Plan: Items screen redesign (tiles, two-line rows, family grid, Edit family)

**Branch**: `021-items-screen-redesign` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/021-items-screen-redesign/spec.md`

## Summary

The Items screen gets four count tiles that filter the list, two-line rows, a "By family" view where each family is one row that opens into its grid, and one Edit family form that saves everything together. Three new commands do the work the screen cannot do alone:

- `items.counts`: the four tile counts.
- `items.listRows`: a paged list of item and family rows, searched through the existing search index.
- `families.saveEdit`: one transaction for the family's details, its items' price, HSN and active changes, and its new items with their opening stock.

Everything else is reused: `families.grid` and core `buildVariantGrid` for the grid, Adjust stock, History, the item edit form, the row ⋯ menu and the More menu.

```
ItemsScreen
 |-- ItemTiles        items.counts                         NEW
 |-- search + view    "/" focus, By family | Flat list     NEW
 `-- ItemList         items.listRows (paged, searched)     NEW
      |-- ItemRow        two lines, Adjust stock, ⋯         CHANGED
      `-- FamilyRow      name, shape, range, total, ⋯       NEW
           `-- FamilyGrid  families.grid, arrows, A/Enter/H NEW
EditFamilyDialog      families.get -> families.saveEdit    NEW
```

Example: the owner opens Apex Exterior Emulsion's Edit family form. They change APX2 1 L from ₹345.00 to ₹360.00, untick APX99 4 L, add the size 10 L (₹1,450.00 for APX1 10 L, opening 2 pcs) and save. One transaction then writes:

- the price change;
- the deactivation;
- 3 new items;
- 1 opening movement of 2 pcs, for APX1 10 L.

If the new APX2 10 L duplicates an item that already exists, none of it is saved, and the form shows the refusal on the APX2 10 L row.

## Technical Context

**Language/Version**: TypeScript (strict), React 18, Node in Electron 43

**Primary Dependencies**: Radix Themes 3.3.0, `@radix-ui/react-icons` 1.3.2, Drizzle 0.45 + better-sqlite3, Zod, all present. No new package.

**Storage**: SQLite, no schema change and no migration (data-model.md). The view choice is kept in the page's local storage under `shopos.itemsView` (research D7).

**Testing**:
- Vitest for core (the edit diff, the row grouping rules), done test-first.
- Integration tests with an in-memory database for the three commands. `families.saveEdit` writes prices and stock, so its tests come first.
- Screen-to-database tests (`installRealShopos`) for the tiles, the grid and Edit family.
- Playwright for one walk through each story.
- Tests find elements by `data-testid` (#305).

**Target Platform**: the desktop app, at desktop and tablet widths (1,024 px and up)

**Project Type**: desktop app: core, main process (repository, service, IPC) and renderer

**Performance Goals**:
- Tile counts and the first page of rows appear with the screen, within the 0.2 s that NFR-001 asks of search.
- Opening a family's grid feels instant.
- Measured with 50,000 items (research O2).

**Constraints**:
- Money in integer paise and quantity in integer thousandths (constitution III).
- Opening stock only through a stock movement (II).
- A saved bill never changes (I).
- Component 120 lines, function 40, file 200.
- No inline styles or hex colours. Text comes from `uiText`.
- Light and dark both work.

**Scale/Scope**: 1 screen rebuilt, 3 new commands, 1 new dialog. Up to 50,000 items and a few thousand families (NFR-001).

## Constitution Check

| Principle | Check | Result |
|---|---|---|
| I Saved bills never change | A price change writes the item's `selling_price_paise` only; bill lines keep their own rate. The integration test checks a bill saved before the edit, line by line | Pass |
| II Stock from records | Existing stock is read-only in the form. New items' opening stock goes through the existing `insertVariants` (one `opening` movement each), the same path as `families.addVariants` | Pass |
| III Integers | Prices typed in rupees go through core's money parser into paise; no float on any path | Pass |
| IV Offline-first | All local | Pass |
| V Rules in core | The rules live in `@shopos/core` as pure functions, never in the screen or the repository: <br>- what the form changed (`diffFamilyEdit`); <br>- the lock reason; <br>- the family-row summary text; <br>- whether one family's items have "mixed units" | Pass |
| VI Test-first | `families.saveEdit` (prices, stock) and the core functions get failing tests first; rollback on a mid-save refusal is tested | Pass |
| VII Simplicity | Three commands, each needed (research D1, D3, D4); no package; no table; the bill's grid key handling moves to `shared/` instead of a copy | Pass |
| VIII Names | `ItemTiles`, `FamilyRow`, `diffFamilyEdit`, `isUnitLocked`, `minPricePaise` | Pass |
| IX Small, placed | One folder per component and hook; `ItemsScreen.tsx` (195 lines today) becomes a composition under 120 | Pass |
| X Design | Radix tokens and props; the chosen tile has a pressed shape plus `aria-pressed`; "Needs correction" and "Inactive" are words; checked in both themes | Pass |

Re-checked after design: no violations. One spec change is recorded in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/021-items-screen-redesign/
|-- spec.md
|-- plan.md              this file
|-- research.md          D1-D10, open items O1-O3
|-- data-model.md        read models and the edit input; no schema change
|-- quickstart.md        scenarios to run
|-- contracts/
|   |-- ipc-commands.md  items.counts, items.listRows, families.saveEdit
|   `-- items-screen.md  tiles, rows, grid keys, test ids, storage key
|-- checklists/requirements.md
`-- tasks.md             (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/core/src/catalogue/
|-- itemListCommands.ts        Zod: items.counts, items.listRows   NEW
|-- familyEditCommand.ts       Zod: families.saveEdit              NEW
|-- familyEdit.ts              diffFamilyEdit, isUnitLocked        NEW
`-- familyRowSummary.ts        "3 base paints x 2 sizes · 6 items" NEW

apps/desktop/src/main/
|-- repositories/ItemListRepository/   counts, grouped page        NEW
|-- services/itemList/ItemListService  rows + search index         NEW
|-- services/families/FamilyService    + saveEdit (one transaction) CHANGED
`-- ipc/                                3 commands, 5 places        CHANGED

apps/desktop/src/renderer/
|-- features/inventory/ItemsScreen/     composition only            CHANGED
|   `-- components/
|       |-- ItemTiles/                  4 tiles, aria-pressed       NEW
|       |-- ItemListToolbar/            search, "/", view toggle    NEW
|       |-- ItemList/                   rows, empty state           NEW
|       |   `-- components/ ItemRow/ FamilyRow/ FamilyGrid/
|       `-- (ItemRowActions, ItemsMoreMenu kept)
|-- features/inventory/hooks/
|   |-- useItemCounts/  useItemRows/  useItemsView/                 NEW
|-- features/items/EditFamilyDialog/    form, diff, summary, save   NEW
`-- shared/grid/moveFocusInGrid.ts      from billing VariantGrid    MOVED
```

**Structure Decision**: the existing layers, bottom-up. Core rules first, then repository, service, IPC, hooks and components. `items.list` stays as it is for its other users: the side menu's count, labels and merge (research D3).

### Delivery: PRs after this docs PR

| PR | Stories | What | Estimate |
|---|---|---|---|
| 1 | US1 | `items.counts` + flat, paged `items.listRows` without search (so every tile filters in the database) + `ItemTiles` replacing the checkboxes | about 600 lines |
| 2 | US2 | search through the search index in `items.listRows` + two-line `ItemRow` + "/" | about 400 lines |
| 3 | US3 | grouping in `items.listRows`, `FamilyRow`, `FamilyGrid`, shared arrow keys, view toggle | about 650 lines |
| 4 | US4 | core `diffFamilyEdit` + `families.saveEdit` service and command (test-first) | about 500 lines |
| 5 | US4 | `EditFamilyDialog` and its screen-to-database test | about 600 lines |

Each PR leaves the app working and updates the onboarding guides for the flow it changes. These estimates are guesses until `pnpm pr:size` measures each PR.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| Spec FR-015 tightened: kind and unit are **always** read-only in Edit family, with the reason shown (research D5) | No command changes a family's kind or base unit today. Changing the unit of an item with stock would reinterpret every stock movement and bill line quantity (constitution I, II) | Unlocking them when there is no stock and no bill needs a new rule and command for a rare case; a new family can be made instead |
| Three new commands instead of reusing `items.list` | Paging by family and counting four groups cannot be done in the screen without loading every item (up to 50,000) | Grouping in the renderer from `items.list` breaks paging and the totals (research D1) |
