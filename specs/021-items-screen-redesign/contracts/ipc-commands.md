# IPC commands: spec 021

Three new commands, added in the five places every command lives in (`shopos-electron-ipc`): the Zod schema in core, the command map type, the handler, the preload allow-list and this contract. Every input is validated in main; money is integer paise and quantity integer thousandths. Existing commands are unchanged.

| Command             | Input                                                                                                                              | Result                                                                                                             | Error codes                                                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `items.counts`      | `{}`                                                                                                                               | `{ allActive, needsCorrection, families, inactive }` (data-model ItemCounts)                                       | none                                                                                                                                                                                            |
| `items.listRows`    | `{ tile: "allActive" or "needsCorrection" or "families" or "inactive", view: "byFamily" or "flat", query?, limit, offset }`        | `{ rows[], total }`, each row an item row or a family row (data-model ItemListRow); `total` counts rows, not items | `INVALID_FIELD` (limit outside 1 to 500, query over 80 characters)                                                                                                                              |
| `families.saveEdit` | `{ familyId, family{ name?, categoryId?, brandId?, spec? }, itemChanges[], newValues{}, newItems[] }` (data-model FamilyEditInput) | `{ family, variants[] }` after the commit                                                                          | `NOT_FOUND`, `DUPLICATE_NAME`, `DUPLICATE_SIGNATURE`, `INVALID_FIELD` (a missing price: `field: "price"`), `INVALID_QUANTITY`, `MERGED`; each with `{ rowKey, field }` when it is about one row |

## Rules

**`items.listRows`**

- Without `query`, rows are ordered by name, ignoring case, as `items.list` is today.
- With `query`, the rows are the search index's matches in its rank (research D2), then items whose name, item code or a search name contains the text, by name (research O3). Inactive items are not in the index, so the "Inactive" tile gets the second part only. `total` counts every match.
  - **Now (PR 2):** every row is an item row: each matching item, ranked by its own sales.
  - **From PR 3 (`view: "byFamily"`):** an item match inside a family shows as that family's row, with `matchedVariantId` set.
- `view: "flat"` returns item rows only. `view: "byFamily"` folds families of 2 or more items in the tile into one family row each.
- `tile: "families"` returns family rows only, whatever `view` is.

**`families.saveEdit`**

- One transaction: the family, the item changes, then the new items with their opening movements. Any refusal rolls all of it back.
- After the commit, the search index is refreshed for the family.
- A new price applies to bills saved afterwards; saved bill lines keep their rate (constitution I).
- `rowKey` is the item's id for an existing item, and the new combination's axis signature (for example `size=10 L|base=APX2`) for a new one.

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
       total: 196 }

families.saveEdit { familyId, family: {},
  itemChanges: [{ variantId: <APX2 1 L>, pricePaise: 36000 },
                { variantId: <APX99 4 L>, isActive: false }],
  newValues: { size: ["10 L"] },
  newItems: [{ axes: { base: "APX1", size: "10 L" },
               pricePaise: 145000, openingQtyMilli: 2000 }, ...] }
  -> { family, variants: [... 9 variants ...] }
  or { code: "DUPLICATE_SIGNATURE", rowKey: "base=APX2|size=10 L",
       field: "axes" }   and nothing saved
```
