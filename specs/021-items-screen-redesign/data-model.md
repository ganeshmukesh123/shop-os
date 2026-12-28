# Data model: Items screen redesign (spec 021)

**No schema change and no migration.** The feature reads the existing `item_family`, `item_variant`, `stock_movement` and search tables, and writes through the existing family and variant paths. What is new is the shape of what the commands return and accept.

## Tables used

| Table | Columns read or written | By |
|---|---|---|
| `item_family` | `name`, `kind`, `category_id`, `brand_id`, `spec`, `axis_keys` | read for rows and the form; `name`, `category_id`, `brand_id`, `spec` written by `families.saveEdit` |
| `item_variant` | `family_id`, `item_code`, `display_name`, `base_uom`, `selling_price_paise`, `stock_milli`, `is_active`, `hsn_code`, `axes`, `merged_into_id` | read for rows, counts, grid; `selling_price_paise`, `hsn_code`, `is_active` written for existing items; new rows inserted for new items |
| `stock_movement` | one `opening` row per new item with opening stock | written by `insertVariants`, as `families.addVariants` does today |

## Read models (returned by the new commands)

### ItemCounts (`items.counts`)

| Field | Type | Rule (research D10) |
|---|---|---|
| `allActive` | integer | active items, not merged |
| `needsCorrection` | integer | active items with `stock_milli < 0` |
| `families` | integer | families with 2 or more active items |
| `inactive` | integer | inactive items, not merged |

Example, the design's shop: `{ allActive: 214, needsCorrection: 3, families: 18, inactive: 7 }`.

### ItemListRow (`items.listRows`), one of two kinds

**Item row** (`kind: "item"`): an item shown on its own, in the flat view or as a family of one.

| Field | Type | Example |
|---|---|---|
| `id` | id | |
| `name` | text | Anchor switch 6A |
| `itemCode` | text | ANC-6A |
| `unit` | text | pcs |
| `pricePaise` | integer | 3500 |
| `stockMilli` | integer | 205000 |
| `isActive` | boolean | true |
| `needsCorrection` | boolean | false (true when stock is below zero) |
| `familyId` | id | the item's family |

**Family row** (`kind: "family"`): a family with 2 or more items in the chosen tile, in the By family view.

| Field | Type | Example |
|---|---|---|
| `familyId` | id | |
| `name` | text | Apex Exterior Emulsion |
| `axes` | list of `{ key, valueCount }`, in the family's grid order | base_type 3, size 2 (the screen gives each key its words from `uiText`, so Hindi can be added) |
| `itemCount` | integer | 6 |
| `minPricePaise`, `maxPricePaise` | integer | 32000, 142000 |
| `stockMilli` | integer or null | 30000 (null when units are mixed, research D9) |
| `unit` | text or null | pcs |
| `needsCorrectionCount` | integer | 0 |
| `matchedVariantId` | id or null | with a search term, the item that matched (kept in the IPC payload for the deferred Items-shortcuts spec; unused by the renderer after PR #333) |

The line "Family · 3 base paints × 2 sizes · 6 items" is made by core `describeFamilyRow(axes, itemCount)`, not stored; each axis is passed with its words for one and many (`{ one: "base paint", many: "base paints" }`). The stock total comes from core `familyStockTotal` over the stock summed per unit: one unit gives a total, mixed units give none (research D9).

## Write model

### FamilyEditInput (`families.saveEdit`)

| Part | Fields | Rules |
|---|---|---|
| `familyId` | id | must exist and not be merged |
| `family` | `name?`, `categoryId?`, `brandId?`, `spec?` | as `families.update`: name 1 to 120 characters, unique among families |
| `itemChanges[]` | `variantId`, `pricePaise?`, `hsnCode?`, `isActive?` | each variant must belong to the family and appear once; price a whole number of paise ≥ 0; HSN as `variants.update` checks it; reactivating a merged item refused with `MERGED` |
| `newItems[]` | `axes`, `pricePaise`, `openingQtyMilli?`, `hsnCode?` | one per new combination (axis values trimmed, non-empty); price required; the combination must not exist (`DUPLICATE_SIGNATURE`); opening stock ≥ 0, whole for a no-decimal unit |

Kind and unit are not in the input (research D5).

### Family edit: from form to save

```
form opens   families.get --> draft (every field as saved)
owner types  draft changes; core diffFamilyEdit(saved, draft)
             --> { priceChanges[{ variantId, wasPaise, nowPaise }],
                   deactivated[], reactivated[], newItems[], familyChanged }
             --> summary "1 price changed · 1 deactivated · 3 new"
Save         families.saveEdit(input from the diff)
             one transaction: family -> items -> new items + opening moves
             any refusal: roll back all, return { code, rowKey, field }
after commit search index refreshed for the family; list and counts reload
```

### State of one item in the form

```
existing, active  --untick-->  will be inactive  --Save-->  inactive
existing, inactive --tick-->   will be active    --Save-->  active
(new value typed) --Show combinations--> new (price needed) --Save--> active
                                                     |
                                     opening stock > 0 --> one opening movement
```

Stock of an existing item is never written by the form; Adjust stock remains the only way, and it records a movement.
