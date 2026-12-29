# Items screen contract: spec 021

What the screen promises: what each part shows, its keys, the words it uses, and the test ids tests use (#305: ids in each component's `constants.ts`, values `<component>-<element>`).

## Parts

| Part | Shows | Keys | Test ids (constant) |
|---|---|---|---|
| `ItemTiles` | 4 tiles: "All active items", "Needs correction", "Families", "Inactive", each with its count; the chosen one pressed (`aria-pressed="true"`) | Tab between tiles, Enter or Space chooses | `ITEM_TILES_TEST_IDS.tileButton` (one id, picked by its words) |
| `ItemListToolbar` | search box "Search name, code or alias", the view switch "By family" / "Flat list", and the count: "3 items" when each row is one item, "5 items in 2 rows" when a family row holds several (owner's choice, 2026-12-07) | — (no Items shortcuts for now; keys come back with their own spec) | `searchInput`, `viewOption`, `countText` |
| `ItemRow` | line 1 name; line 2 "ANC-6A · pcs" and, when it applies, "Needs correction: stock below zero" or "Inactive"; price; stock with unit; Adjust stock; ⋯ | as today | `row`, `nameText`, `detailText`, `priceText`, `stockText` |
| `FamilyRow` | ▸/▾, name; "Family · 3 base paints × 2 sizes · 6 items" (+ "1 needs correction" or "{n} need correction" in orange when any); "320 – 1,420"; "30 pcs" or "mixed units"; Edit family | Enter or the ▸ button opens or folds | `row`, `toggleButton`, `editFamilyButton`, `warningText`, `gridCell` |
| `FamilyGrid` | the side attribute named in the corner ("Base paint"), rows × columns (tabs for a third attribute), each cell "₹320.00" over "6 pcs" with no ⋯ button, "Inactive" or "Needs correction" word on such a cell; muted hint line under the grid ("Click a cell to edit; right-click for Adjust stock and other actions.") | click or Enter edits the item; right-click opens its menu (Adjust stock first); no single-key shortcuts (owner, 2026-12-07: no Items shortcuts for now; keys come back with their own spec) | `cellButton`, `tab`, `cornerHeader`, `hintText`, `errorMessage` |
| `EditFamilyDialog` | name, kind and unit (read-only, reason), category, brand, paint, safety, warranty and serial tracking (read-only), attribute values + new values, "Show combinations", items table (active, item, price with "was ₹345.00", stock, HSN), new rows marked "new", the change summary, Close and Save changes | Esc asks before discarding changes | `dialog`, `nameInput`, `priceInput`, `activeCheckbox`, `newValueInput`, `showCombinationsButton`, `summaryText`, `saveButton`, `errorMessage` |

## Words (all in `uiText.items`)

| Key | Text |
|---|---|
| tiles | "All active items", "Needs correction", "Families", "Inactive" |
| views | "By family", "Flat list" |
| detail warning | "Needs correction: stock below zero" |
| family line | "Family · {axes} · {count} items", axes joined as "3 base paints × 2 sizes" |
| mixed | "mixed units" |
| price change | "was {price}" |
| summary | "1 price changed" or "{n} prices changed", "{n} deactivated", "{n} reactivated", "{n} new", "1 other change" or "{n} other changes", joined by " · "; "No changes yet" when none |
| lock reason | "Items already have stock and bills in {unit}." / "Set when the family was made." |
| discard | "Discard your changes to {family}?" |

## Storage

| Key | Values | Default | Read failure |
|---|---|---|---|
| `shopos.itemsView` (page local storage) | `byFamily`, `flat` | `byFamily` | treated as the default |

## Unchanged

Add item, the More menu (New family, Import, Labels, Data issues, Merge log), the row ⋯ menu, Adjust stock, History, the item edit form, the empty state and the side menu's count.
