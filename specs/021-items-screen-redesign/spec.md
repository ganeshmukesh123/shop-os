# Feature Specification: Items screen redesign (tiles, two-line rows, family grid, Edit family)

**Feature Branch**: `021-items-screen-redesign`

**Created**: 2026-12-06

**Status**: Built

**Input**: User description: "Items screen redesign, design G step 4: the Items table changes that spec 019 left out of scope: summary tiles above the table, two-line item rows, the base paint × size grid for families, and the Edit family form."

**Owner request**: 2026-12-06, the last step of the Items screen redesign (final design "G"). Design: <https://claude.ai/artifact/3txGHQHYqjhaGBYsfNEh3a>, Final page, frames "2 · Items screen" and "4 · Edit family form". Earlier steps: row actions under ⋯ (#302) and the Items tools under More (#303), both in spec 002; the collapsible side menu (spec 019, #308). The owner chose the number 021.

**PRD source**: `docs/reference/PRD.md` FR-ITM-001 (families and variants), FR-ITM-002 (combinations made in one step), FR-ITM-003 (what a variant carries: code, HSN, price, active flag), FR-ITM-007 (search by any name or item code), FR-STK-007 (negative stock flagged for correction), FR-BIL-002 and FR-BIL-003 (the variant grid and its arrow keys, already on the bill), NFR-010 (ease of learning), NFR-011 (no information by colour alone), NFR-012 (screen text in one place), NFR-013 (desktop and tablet screens).

**Depends on**: `001-shop-os-mvp` (the Items screen, stock adjustment), `002-items-variants-tinting` (families, variants, the variant grid, the new-family form, the row ⋯ menu and the More menu), `019-app-navigation` (the side menu around the screen).

## Today and after

Today every variant is its own row, and a family's six paint packs are six rows that look like six unrelated items:

```
Items                                   [More v] [Add item]
[Search items by name]  [ ] Show inactive  [ ] Needs correction
+---------------------------------------------------------+
| Name                     Unit  Price      Stock  Status |
| Anchor switch 6A         pcs   ₹35.00       205         |
| Apex Ext. APX1 1 L       pcs   ₹320.00        6         |
| Apex Ext. APX1 4 L       pcs   ₹1,200.00      4         |
| ... 4 more Apex rows ...                                |
| Wall putty 20 kg         bag   ₹[PRICE]      -2  Needs.. |
+---------------------------------------------------------+
```

After, the screen opens with counts that are also filters, each row says more in two lines, and a family folds into one row that opens to a grid:

```
Items                                   [More v] [+ Add item]
[All active 214] [Needs correction 3] [Families 18] [Inactive 7]
[Search name, code or alias]   (By family) ( Flat list )
+---------------------------------------------------------+
| Item                          Price (₹)     Stock       |
| Anchor switch 6A                 35.00    205 pcs  [..] |
| ANC-6A · pcs                                            |
| v Apex Exterior Emulsion   320 - 1,420     30 pcs  [..] |
|   Family · 3 base paints x 2 sizes · 6 items            |
|     Base paint |    1 L            |    4 L             |
|     APX1       | ₹320.00  6 pcs    | ₹1,200.00  4 pcs   |
|     APX2       | ₹345.00  6 pcs    | ₹1,290.00  4 pcs   |
| Wall putty 20 kg               [PRICE]   -2 bag    [..] |
| WP-20 · bag · Needs correction: stock below zero        |
+---------------------------------------------------------+
```

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See the shop's item counts and filter by them (Priority: P1)

The owner opens Items and sees at a glance how many active items there are, how many need a stock correction, how many families and how many inactive items, and moves to any of those groups with one click or key, instead of finding and ticking checkboxes.

**Why this priority**: The counts answer the owner's first question ("is anything wrong?") before any searching, and they replace the two filter checkboxes, so the rest of the redesign builds on them.

**Independent Test**: In the demo shop, open Items: each tile's count equals the number of rows its list shows when it is chosen; after selling Putty Knife below zero, "Needs correction" counts it and its list shows it.

**Acceptance Scenarios**:

1. **Given** a shop with 214 active items, 3 below zero, 18 families and 7 inactive items, **When** the owner opens Items, **Then** four tiles show "All active items 214", "Needs correction 3", "Families 18" and "Inactive 7", and "All active items" is the chosen tile.
2. **Given** the Items screen, **When** the owner chooses "Needs correction", **Then** only the 3 items below zero are listed, that tile is marked as chosen by shape and word (not by colour alone), and the search box keeps what was typed.
3. **Given** "Inactive" is chosen, **When** the owner reactivates an item from its ⋯ menu, **Then** the item leaves the list and both counts change at once (Inactive 6, All active items 215).
4. **Given** a sale takes an item below zero on another screen, **When** the owner comes back to Items, **Then** "Needs correction" counts it.

---

### User Story 2 - Read each item in two lines (Priority: P1)

Each row shows the item's name in its first line and its item code, unit and any warning word in a smaller second line, with price and stock (with its unit) in their own columns and the row's actions at the end.

**Why this priority**: More facts per row with fewer columns: the separate Unit and Status columns go, so the table fits a smaller screen without losing information.

**Independent Test**: In the demo shop, the Teflon Tape row shows its name, then its code and "pcs"; Putty Knife shows "Needs correction: stock below zero" in its second line and its stock as "-1 pcs".

**Acceptance Scenarios**:

1. **Given** Anchor switch 6A (code ANC-6A, pcs, ₹35.00, 205 in stock), **When** the list shows it, **Then** line 1 reads "Anchor switch 6A", line 2 reads "ANC-6A · pcs", price "35.00" and stock "205 pcs".
2. **Given** Wall putty 20 kg at -2 bags, **When** the list shows it, **Then** line 2 ends with the words "Needs correction: stock below zero", and the stock "-2 bag" has a warning look as well as the minus sign.
3. **Given** an inactive item listed under "Inactive", **When** the list shows it, **Then** line 2 carries the word "Inactive".
4. **Given** the owner searches "anc-6", **When** results appear, **Then** Anchor switch 6A is found by its item code; a search name such as "nal" finds Bib Tap Brass 15mm.

---

### User Story 3 - Fold a family into its grid (Priority: P2)

In the "By family" view a family is one row with its name, its shape ("3 base paints × 2 sizes · 6 items"), its price range and its total stock. Opening it shows a grid, one attribute down the side and one across the top, each cell one item with its own price and stock. Clicking a cell edits it and right-clicking opens Adjust stock and the rest of its actions (grid keyboard shortcuts are deferred to their own spec).

**Why this priority**: Families are where the flat list hurts most (a paint family of 6 packs is 6 near-identical rows), and the grid is the same picture the counter already uses on the bill, so staff learn it once.

**Independent Test**: In the demo shop, the PVC Pipe and House Wire families each show as one row; opening one shows its grid as the bill's variant grid lays it out; a right-click on a cell opens Adjust stock for the cell's item.

**Acceptance Scenarios**:

1. **Given** Apex Exterior Emulsion with 3 base paints × 2 sizes, prices ₹320 to ₹1,420 and 30 pcs in all, **When** "By family" is chosen, **Then** it is one closed row reading "Apex Exterior Emulsion", "Family · 3 base paints × 2 sizes · 6 items", "320.00 – 1,420.00" and "30 pcs".
2. **Given** that row, **When** the owner opens it (click or Enter), **Then** a grid shows APX1, APX2, APX99 down the side and 1 L, 4 L across, each cell with its price and stock, and closing it folds it back.
3. **Given** the grid is open, **When** the owner clicks APX2 4 L, **Then** its edit form opens; a right-click on it opens its menu, Adjust stock first, then Edit, Units, Names and codes, History, Add variants, Merge and Deactivate (the cell has no ⋯ button, design board 2; no single-key shortcuts per owner decision 2026-12-07 — keys come back with their own spec).
4. **Given** "Flat list" is chosen, **When** the list shows, **Then** every item is its own two-line row as in User Story 2, families included.
5. **Given** a family with one attribute (Apex Pastel, 2 sizes), **When** it is opened, **Then** the grid has one row.

---

### User Story 4 - Edit a whole family in one form (Priority: P2)

From a family's row the owner opens "Edit family" and, in one form, renames it, changes its category and brand (paint, safety, declared pack quantity/unit, warranty and serial-tracking fields stay shown as saved and are edited per item), changes prices and HSN of its items, deactivates items no longer stocked, and adds new attribute values (a new 10 L size) with prices and opening stock for the new items. One Save applies all of it, and the form says what will change before saving.

**Why this priority**: Today the owner edits each pack one at a time and adds a size through a separate dialog. A price revision across a paint family is the common case, so it gets one form. It comes after the grid because the grid is where the owner sees the result.

**Independent Test**: Open Edit family on Apex Exterior Emulsion, change APX2 1 L from ₹345.00 to ₹360.00, untick APX99 4 L, add size 10 L with a price for APX1 10 L, and Save: the grid shows ₹360.00, APX99 4 L is inactive, the new item exists with its opening stock, and a bill saved before still shows ₹345.00.

**Acceptance Scenarios**:

1. **Given** Edit family is open for Apex Exterior Emulsion, **When** the owner changes APX2 1 L to ₹360.00, **Then** the cell shows "was ₹345.00" beside it and the summary reads "1 price changed".
2. **Given** the family's items have stock or bills, **When** the form opens, **Then** kind and unit are shown read-only with the reason ("items already have stock and bills in pcs"), and stock of existing items is read-only (changed only through Adjust stock).
3. **Given** the owner types "10 L" as a new Size value and chooses "Show combinations", **When** the table updates, **Then** one new row per base paint appears marked "new", each asking for a price and an opening stock; existing values cannot be removed or renamed here.
4. **Given** 1 price change, 1 item unticked and 3 new rows, **When** the owner chooses Save changes, **Then** all of it is saved together or, if any part is refused, none of it is, and the form names the field at fault.
5. **Given** a new combination duplicates an existing item, or a new row has no price, **When** the owner saves, **Then** nothing is saved and the row says why.
6. **Given** unsaved changes, **When** the owner closes the form (Close or Esc), **Then** the form asks before throwing the changes away.

### Edge Cases

- **A family with more than two attributes** (House Wire: size × colour × pack) opens with the extra attribute as tabs above the grid, as the bill's variant grid does.
- **A grid cell with no item** (a combination never made or deleted) shows "None".
- **An inactive item in a family** is left out of the grid, the price range and the stock total unless "Inactive" is chosen; then it shows with the word "Inactive".
- **An item below zero inside a family**: its cell shows the stock with the warning word, and the family row's second line says "1 needs correction", so a folded family never hides a problem.
- **A merged-away item** never appears in any tile, row or grid (as today).
- **All items of a family inactive**: the family appears only under "Inactive".
- **A search that matches one item of a family** shows the family opened at that cell, so the match is visible.
- **A tile with a count of 0** stays shown and can be chosen; its list shows the empty state ("No item needs correction").
- **Very long names** wrap within line 1; the code and unit line never pushes the price and stock columns.
- **Tablet width (1,024 px)** with the side menu expanded: the four tiles stay on one row or wrap to two; the table scrolls inside its box, never the whole page sideways.
- **Two people editing**: the counter has one computer today; if a family changed after the form opened (from a bill's new negative stock, for example), Save still applies only the owner's own changes and stock shown in the form is refreshed.
- **Printing** is not affected: printed bills and labels never show the Items screen.

## Requirements *(mandatory)*

### Functional Requirements

**Tiles (US1)**

- **FR-001**: The Items screen MUST show four tiles above the list: "All active items", "Needs correction", "Families" and "Inactive", each with its count, in that order (FR-STK-007, NFR-010).
- **FR-002**: Each tile MUST act as a filter for the list; exactly one is chosen at a time, "All active items" when the screen opens. The chosen tile MUST be marked by shape and state as well as colour, and its state MUST be announced to screen readers (NFR-011).
- **FR-003**: The counts MUST be correct whenever the list is shown or changed on this screen (after adding, editing, adjusting stock, deactivating, reactivating, merging or importing), and MUST count items (variants) except "Families", which counts families with two or more active items (the families that show as a family row, FR-009).
- **FR-004**: The tiles MUST replace the "Show inactive" and "Needs correction" checkboxes; every list those checkboxes gave MUST still be reachable.

**Rows and search (US2)**

- **FR-005**: Each item row MUST show two lines: the item's name; then its item code, its unit and, when it applies, the words "Needs correction: stock below zero" or "Inactive". Price and stock MUST be in their own right-aligned columns, the stock with its unit (FR-ITM-003, NFR-011).
- **FR-006**: The row's actions MUST stay as built in spec 002: "Adjust stock" and the ⋯ menu for an item; "Edit family" for a family row (each individual item's actions live inside the open family grid, FR-011).
- **FR-007**: The search box MUST match an item's name, item code or any of its search names (FR-ITM-006, FR-ITM-007). ~~Focused by "/"~~: removed (owner, 2026-12-07: no Items shortcuts for now; keys come back with their own spec).

**Family view (US3)**

- **FR-008**: The screen MUST offer two views, "By family" and "Flat list"; "By family" is the default. The choice MUST be remembered on this computer.
- **FR-009**: In "By family", each family with two or more items MUST be one row showing its name, its attributes and item count ("3 base paints × 2 sizes · 6 items"), its lowest to highest price and its total stock, counting only the items in the chosen tile. A family with one item MUST show as an ordinary item row.
- **FR-010**: Opening a family row MUST show its items as a grid with one attribute down the side and one across the top (extra attributes as tabs), each cell showing that item's price and stock, laid out as the bill's variant grid lays it out (FR-BIL-002).
- **FR-011**: A click (or Enter) on a grid cell MUST open the item's edit form, and a right-click MUST open the item's menu: Adjust stock, then the rest of its actions (FR-BIL-003). The cell has no ⋯ button and no single-key shortcuts (owner, 2026-12-07: no Items shortcuts for now; keys come back with their own spec).
- **FR-012**: Opening and folding a family MUST NOT move the keyboard focus out of the list or lose the search text; the open families MUST stay open after an action on one of their items.

**Edit family (US4)**

- **FR-013**: "Edit family" MUST open a form showing the family's name, kind, unit, category, brand, its paint, safety, warranty and serial-tracking fields, its attributes with their values, and a table of its items (active tick, name, price, stock, HSN).
- **FR-014**: The form MUST let the owner change the family name, category and brand; each item's price, HSN and active tick; and add new values to an attribute, which adds one new item per new combination, each needing a price and taking an optional opening stock (FR-ITM-002, FR-ITM-003). Paint, safety, declared pack quantity/unit, warranty and serial-tracking fields MUST stay read-only in Edit family (shown as saved; edited per item, owner decision 2026-12-29, research D11).
- **FR-015**: Kind and unit MUST be shown read-only in Edit family, with the reason ("items already have stock and bills in pcs", or that they were set when the family was made); no command changes them today (plan research D5). Existing attribute values MUST NOT be removed or renamed, and existing items' stock MUST be read-only (changed only through Adjust stock, which records a movement).
- **FR-016**: Before saving, the form MUST show each changed price with its old value ("was ₹345.00") and a summary of the changes ("1 price changed · 1 deactivated · 3 new").
- **FR-017**: Save MUST apply every change in the form together or none of them. A refused change MUST name its row and field, and nothing MUST be saved.
- **FR-018**: A new price MUST apply to bills saved after it; saved bills MUST keep the price they were saved with (constitution: saved bills never change).
- **FR-019**: Opening stock for a new item MUST be recorded as a stock movement, as creating an item does today (constitution: stock is the sum of movements).
- **FR-020**: Closing the form with unsaved changes MUST ask before discarding them.

**Across the screen**

- **FR-021**: Every text MUST come from the app's one text list (NFR-012); money, quantities and units MUST use the shared formats (₹1,00,000.00, "205 pcs").
- **FR-022**: The whole screen MUST work in light and dark, and by keyboard alone, with every status shown by a word (NFR-011). _(Partly open for grid-cell secondary actions after PR #333 removed single-key grid shortcuts: **Flat list** provides full keyboard-only access to Adjust stock and ⋯ until the follow-up shortcuts spec lands.)_
- **FR-023**: The screen's other behaviour MUST stay as built: the More menu's tools, Add item, the empty state, and the side menu's "needs correction" count (which MUST equal the "Needs correction" tile).

### Key Entities

- **Item (variant)**: one sellable thing with its item code, unit, price, stock, HSN and active flag (existing). The tiles count items.
- **Family**: a named group of items that differ by attributes such as base paint and size (existing). Shown as one row with a grid; edited as a whole in Edit family.
- **Attribute value**: one value of a family's attribute (APX2, 4 L) (existing). Edit family only adds them.
- **Item list view**: "By family" or "Flat list", remembered per computer (new; not shop data: kept the way the side menu's choice is kept (spec 019), in this computer's page storage, not in the shop's database).

No new kind of shop record is added; prices, items and stock movements are written through the rules that exist today.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From opening Items, the owner reaches the list of items needing a correction in 1 click (against 1 checkbox today; keyboard tile shortcut deferred with Items shortcuts, owner 2026-12-07), and sees the count without choosing anything.
- **SC-002**: ~~With the demo shop on a 1,366 × 768 screen and the side menu expanded, at least 25% more items or families are visible without scrolling than today.~~ Amended (owner, 2026-12-07): roomier `--space-3` row padding chosen over 12-row density. Rows are 62 px and 8 items or families are visible on 1,366 × 768 (9 before; 12 with the 44 px rows of PR 2; families fold into 1 row each, keeping full-catalogue scan compact; see `research.md` O1).
- **SC-003**: The owner changes the price of 3 items in one paint family and adds one new size to it in under 2 minutes, with one Save, against one dialog per item today.
- **SC-004**: ~~Starting in the search box, the owner adjusts the stock of APX2 4 L in no more than 6 keystrokes after typing "apex".~~ Deferred (owner, 2026-12-07: no Items shortcuts for now; keys come back with their own spec).
- **SC-005**: After any Edit family save, every bill saved before it shows the same lines, prices and totals as before (checked on the demo shop's saved bills), and every stock total equals the sum of its movements.
- **SC-006**: Every tile, row, cell and form state reads correctly in light and dark, and no status is shown by colour alone (checked on each screen state by eye and by the test for words).

## Assumptions

- The four tiles and their order follow the final design. "All active items" counts each item (variant) once, so a family of 6 packs counts 6.
- The "By family" or "Flat list" choice is kept per computer, like the theme and the side menu (spec 019), and is not shop data.
- Price means the item's normal selling price, the one the list and the bill use today; other price tiers are out of scope here.
- Every item of a family shares one base unit, so a family's stock total is a plain sum ("30 pcs"); a family whose items differ in unit shows "mixed units" instead of a total.
- Edit family adds attribute values but never removes or renames one, because items made from them may have bills; removing a combination is done by unticking its item (deactivating).
- Today's single-item edit form, Adjust stock, History, Add variants and the new-family form stay as they are and are reused, not redesigned.
- ~~The keys A, H and Enter act only while the grid has the focus, so they never fire while typing in the search box.~~ _(Deferred with Items shortcuts, owner 2026-12-07.)_
- The design's mock values (214 items, [PRICE]) are examples, not data; the demo shop is used for every check.
- Out of scope: other price tiers, batch and MRP editing, bulk actions on several selected rows, sorting by column, exporting the list, the bill's own variant grid (unchanged), and phone layouts.
- Delivery will be split into PRs by the plan (likely tiles, then two-line rows and search, then the family grid, then Edit family); docs-only PRs first, as for spec 019.
