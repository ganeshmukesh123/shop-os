# IPC commands: spec 021

Three new commands, added in the five places every command lives in (`shopos-electron-ipc`): the Zod schema in core, the command map type, the handler, the preload allow-list and this contract. Every input is validated in main; money is integer paise and quantity integer thousandths. Existing commands are unchanged.

| Command             | Input                                                                                                                       | Result                                                                                                                                                                     | Error codes                                                                                                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items.counts`      | `{}`                                                                                                                        | `{ allActive, needsCorrection, families, inactive }` (data-model ItemCounts)                                                                                               | none                                                                                                                                                                                                                                      |
| `items.listRows`    | `{ tile: "allActive" or "needsCorrection" or "families" or "inactive", view: "byFamily" or "flat", query?, limit, offset }` | `{ rows[], total, itemTotal }`, each row an item row or a family row (data-model ItemListRow); `total` counts rows, `itemTotal` the items those rows hold (a family row counts its items) | `INVALID_FIELD` (limit outside 1 to 500, query over 80 characters)                                                                                                                                                                        |
| `families.saveEdit` | `{ familyId, family{ name?, categoryId?, brandId?, spec? }, itemChanges[], newItems[] }` (data-model FamilyEditInput)       | `{ family, variants[] }` after the commit                                                                                                                                  | `NOT_FOUND`, `DUPLICATE_NAME`, `DUPLICATE_SIGNATURE`, `INVALID_FIELD` (`details.path` for schema errors such as `newItems.2.pricePaise`), `INVALID_QUANTITY`, `MERGED`, `MISSING_PAINT_FIELDS`; domain refusals carry `{ rowKey, field }` |

## Rules

**`items.listRows`**

- Without `query`, rows are ordered by name, ignoring case, as `items.list` is today.
- With `query`, the matches are the search index's in its rank (research D2), then items whose name, item code or a search name contains the text, by name (research O3). The index ranks each matching item on its own sales (core `rankPreparedVariantMatches`), so the Flat list shows exactly the items that matched; By family folds them into their family's row at the first match, with `matchedVariantId` set. Inactive items are not in the index, so the "Inactive" tile gets the contains matches only. Only ids are held until the page is chosen, so a broad search reads one page of rows. `total` counts every listed row.
- `view: "flat"` returns item rows only. `view: "byFamily"` folds families of 2 or more items in the tile into one family row each.
- `tile: "families"` returns family rows only, whatever `view` is (from PR 3c, when the screen shows family rows).
- A family whose items in the tile all sit on later pages is still one row: paging counts rows, and the family row's figures cover all its items in the tile.

**`families.saveEdit`**

- One transaction: the family, the item changes, then the new items with their opening movements. Any refusal rolls all of it back.
- After the commit, the search index is refreshed for the family.
- A new price applies to bills saved afterwards; saved bill lines keep their rate (constitution I).
- A refusal from the input schema (for example a new item without a price) is `INVALID_FIELD` with `details.path`, the first issue's place (`newItems.2.pricePaise`).
- `rowKey` is the item's id for an existing item, and the new combination's axis signature (sorted, lower-case, for example `base_type=apx2|pack_size=10 l`) for a new one.

## Examples

```
items.counts {}
  -> { allActive: 214, needsCorrection: 3, families: 18, inactive: 7 }

items.listRows { tile: "allActive", view: "byFamily", limit: 200, offset: 0 }
  -> { rows: [
       { kind: "item", name: "Anchor switch 6A", itemCode: "ANC-6A",
         unit: "pcs", pricePaise: 3500, stockMilli: 205000, ... },
       { kind: "family", name: "Apex Exterior Emulsion", itemCount: 6,
         minPricePaise: 32000, maxPricePaise: 142000, stockMilli: 30000,
         unit: "pcs", needsCorrectionCount: 0, ... } ],
       total: 196, itemTotal: 214 }

families.saveEdit { familyId, family: {},
  itemChanges: [{ variantId: <APX2 1 L>, pricePaise: 36000 },
                { variantId: <APX99 4 L>, isActive: false }],
  newItems: [{ axes: { base: "APX1", size: "10 L" },
               pricePaise: 145000, openingQtyMilli: 2000 }, ...] }
  -> { family, variants: [... 9 variants ...] }
  or { code: "DUPLICATE_SIGNATURE", rowKey: "base_type=apx2|pack_size=10 l",
       field: "axes" }   and nothing saved
```
