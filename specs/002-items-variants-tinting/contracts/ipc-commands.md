# Contract: commands added or changed by feature 002

Same rules as `specs/001-shop-os-mvp/contracts/ipc-commands.md`: every command returns `{ ok: true, data }` or `{ ok: false, code, message }`; money is integer paise, quantity is integer thousandths; inputs are validated by the same Zod schemas in `@shopos/core` on both sides; the renderer never touches the database.

## Catalogue and families

| Command                                           | Input                                                                                                                                                                               | Result                                                                                      | Error codes                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `catalogue.categories.list`                       | `{}`                                                                                                                                                                                | `{ categories[] }` (tree, with resolved defaults)                                           |                                                                                     |
| `catalogue.categories.save`                       | `{ id?, parentId?, name, defaultHsn?, defaultBaseUom?, titleTemplate? }`                                                                                                            | `{ category }`                                                                              | `DUPLICATE_NAME`, `TOO_DEEP`, `INVALID_FIELD`                                       |
| `catalogue.brands.list` / `catalogue.brands.save` | `{}` / `{ id?, name }`                                                                                                                                                              | `{ brands[] }` / `{ brand }`                                                                | `DUPLICATE_NAME`                                                                    |
| `catalogue.units.list`                            | `{}`                                                                                                                                                                                | `{ units[] }`                                                                               |                                                                                     |
| `families.previewVariants`                        | `{ axisKeys[], axisValues: { key: values[] } }`                                                                                                                                     | `{ combinations[{ axes, axisSignature, displayName }] }`                                    | `TOO_MANY_AXES` (more than 4, says why), `TOO_MANY_COMBINATIONS` (more than 500, says how many), `UNKNOWN_ATTRIBUTE`, `INVALID_FIELD` (an empty axis value or one containing `\|`) |
| `families.create`                                 | `{ family: { name, kind, categoryId?, brandId?, spec, axisKeys }, variants[{ axes, displayName?, baseUom, allowDecimal, sellingPricePaise, openingQtyMilli, ...variant fields }] }` | `{ family, variants[], duplicates[] }`                                                      | `DUPLICATE_NAME`, `DUPLICATE_SIGNATURE`, `MISSING_PAINT_FIELDS`, `INVALID_QUANTITY` |
| `families.get`                                    | `{ id }`                                                                                                                                                                            | `{ family, variants[], conversions[], barcodes[], searchNames[], prices[] }`                | `NOT_FOUND`                                                                         |
| `families.update`                                 | `{ id, name?, categoryId?, brandId?, spec? }`                                                                                                                                       | `{ family }`                                                                                | `NOT_FOUND`                                                                         |
| `families.addVariants`                            | `{ familyId, variants[] }`                                                                                                                                                          | `{ variants[] }`                                                                            | `DUPLICATE_SIGNATURE`                                                               |
| `variants.update`                                 | `{ id, ...variant fields except axes }`                                                                                                                                             | `{ variant }`                                                                               | `MISSING_PAINT_FIELDS`, `SEALED_PACK_DECIMAL`                                       |
| `variants.setActive`                              | `{ id, isActive }`                                                                                                                                                                  | `{ variant }`                                                                               | `MERGED`                                                                            |
| `variants.setConversions`                         | `{ variantId, conversions[{ uomCode, factorMilli }] }`                                                                                                                              | `{ conversions[] }`                                                                         | `INVALID_FACTOR`, `BASE_UNIT_LISTED`                                                |
| `variants.setBarcodes`                            | `{ variantId, barcodes[{ code, source }] }`                                                                                                                                         | `{ barcodes[], sharedWith[] }` (other variants using the same code; a data issue is logged) | `INVALID_BARCODE`                                                                   |
| `variants.setSearchNames`                         | `{ variantIds[], names[{ name, language, kind }] }`                                                                                                                                 | `{ searchNames[] }`                                                                         | `INVALID_FIELD`                                                                     |
| `variants.setPrices`                              | `{ variantId, prices[{ tierCode, pricePaise }] }`                                                                                                                                   | `{ prices[] }`                                                                              | `UNKNOWN_TIER`                                                                      |
| `variants.addBatch`                               | `{ variantId, batchCode?, mrpPaise, landedCostPaise? }`                                                                                                                             | `{ batch }`                                                                                 | `INVALID_FIELD`                                                                     |

`items.create` and `items.update` from 001 stay and act on a one-variant family. `items.update` with `active: true` on a merged-away item is refused with `MERGED`, as `variants.setActive` is, and nothing in the request is saved (T101, research D6).

Status (2026-11-28, tasks T031 to T035): the US1 commands of this table are built and registered:

- `catalogue.categories.list` and `.save`, `catalogue.brands.list` and `.save`, and `catalogue.units.list`;
- `families.previewVariants`, `.create`, `.get`, `.update` and `.addVariants`;
- `variants.update`, `.setActive` and `.setConversions`.

`variants.setPrices` and `.addBatch` are not built yet (US4). `variants.setBarcodes` and `.setSearchNames` are built with US2: `sharedWith` rows are `{ code, variantId, displayName }`, after following merges. Notes on the built commands:

- Every write refreshes the search index.
- `families.previewVariants` also returns `TOO_MANY_COMBINATIONS` and `INVALID_FIELD` (PR #153).
- `catalogue.categories.save` returns `NOT_FOUND` for an unknown parent.
- `variants.setConversions` returns `UNKNOWN_UNIT` for a unit the shop does not have.

Status (2026-11-28, task T038): `items.search` and `families.grid` (second table) are built early, for the bill's variant grid.

- `items.search` returns `{ results[] }` in rank order, as in the table. Each row also carries `item`, the variant as the bill needs it (unit, decimals), or null for a family row. A family row's `stockMilli` is the sum of its active variants' stock and `pricePaise` its lowest price.
- `families.grid` returns `{ axisKeys, tabs[{ tabAxes, rowValues, columnValues, cells }], items[] }` instead of the table's flat `{ rowAxis, columnAxis, tabAxes, cells }`, so the screen gets the grid exactly as core's `buildVariantGrid` lays it out, plus every variant as a billable item.

## Search, duplicates, merge, data issues

| Command                                  | Input                                                       | Result                                                                                                           | Error codes                                                                           |
| ---------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `items.search`                           | `{ query, limit }`                                          | `{ results[{ kind: "variant" or "family", id, displayName, matchedBy, stockMilli, pricePaise }] }` in rank order |                                                                                       |
| `items.lookupBarcode`                    | `{ code }`                                                  | `{ variants[] }` (two or more opens the chooser; a data issue is logged once per code)                           | `TOO_DEEP` (another merge link remains after 50 links)                                |
| `families.grid`                          | `{ familyId }`                                              | `{ rowAxis, columnAxis, tabAxes[], cells[{ variantId, stockMilli, pricePaise, isActive }] }`                     | `NOT_FOUND`                                                                           |
| `items.checkDuplicates`                  | `{ draft: { name, brandId?, categoryId?, axisSignature } }` | `{ candidates[{ variantId, displayName, reason }] }`                                                             |                                                                                       |
| `items.merge`                            | `{ survivorId, mergedId, reason }`                          | `{ mergeLog, survivor }`                                                                                         | `SAME_ITEM`, `ALREADY_MERGED`, `UNIT_MISMATCH` (base units differ), `REASON_REQUIRED`, `INVALID_QUANTITY` (combined stock violates the survivor’s quantity policy) |
| `items.merge.reverse`                    | `{ mergeLogId, reason }`                                    | `{ reverseLog }`                                                                                                 | `REVERSAL_WINDOW_CLOSED`, `ALREADY_REVERSED`, `SURVIVOR_MERGED`                       |
| `items.merge.list`                       | `{ limit, offset }`                                         | `{ merges[], total }`                                                                                            |                                                                                       |
| `exceptions.list` / `exceptions.resolve` | `{ status?, kind? }` / `{ id, note }`                       | `{ events[] }` / `{ event }`                                                                                     | `NOT_FOUND`                                                                           |

## Tinting

| Command                                   | Input                                                                                              | Result                                                                                                                              | Error codes                                            |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `tint.shades.search`                      | `{ query, brandId? }`                                                                              | `{ shades[] }`                                                                                                                      |                                                        |
| `tint.resolve`                            | `{ productFamilyId, shadeId, packVariantId }`                                                      | `{ baseVariant, formula, lines[{ colorantVariantId, name, qtyMilli, stockMilli }], unitPricePaise, chargePaise, costPaise }`        | `NO_FORMULA` (offer a custom shade), `NOT_A_BASE`      |
| `tint.customShade.save`                   | `{ shadeName, customerLabel?, siteLabel?, baseVariantId, lines[{ colorantVariantId, qtyMilli }] }` | `{ shade, formula }`                                                                                                                | `LABEL_REQUIRED`, `NOT_A_COLORANT`, `INVALID_QUANTITY` |
| `tint.formula.saveVersion`                | `{ shadeId, baseVariantId, lines[] }`                                                              | `{ formula }` (new version, previous one superseded)                                                                                | `NOT_FOUND`                                            |
| `tint.repeat.list`                        | `{ customerName?, siteLabel? }`                                                                    | `{ shades[{ shade, formula, lastBilledAt, baseVariant, sourceBillLineId?, lines[{ colorantVariantId, qtyMilli }] }] }` newest first |                                                        |
| `tint.charges.list` / `tint.charges.save` | `{}` / `{ rules[{ declaredQtyMilli, declaredUom, chargePaise }] }`                                 | `{ rules[] }`                                                                                                                       | `INVALID_FIELD`                                        |

A billed repeat entry includes `sourceBillLineId` and displays the saved colorant amounts. An unbilled custom shade has no source line and uses the ordinary current-formula path.

## Bills (changed)

`bills.save` line input gains optional fields:

```ts
interface IBillLineInput {
  itemId: string; // the variant id (001 name kept)
  quantityMilli: number; // in the entered unit
  enteredUom?: string; // absent = base unit
  ratePaise: number;
  lineDiscountPaise: number;
  tint?:
    | { formulaId: string; sourceBillLineId?: never }
    | { sourceBillLineId: string; formulaId?: never };
}
```

New error codes: `INEXACT_CONVERSION` (the entered quantity does not convert to whole thousandths), `UNKNOWN_UNIT` (no conversion for that unit).

- For an ordinary sale, the server loads `formulaId` and requires the current version for its shade and base variant (`FORMULA_NOT_CURRENT` otherwise).
- For a repeat, the server loads the referenced tinted bill line and its immutable `bill_line_tint` snapshot within the current shop. A missing, out-of-shop or non-tinted source gives `INVALID_TINT_REPEAT_SOURCE`. Use the source line's `tint_formula_id` and saved colorant quantities for the new line and stock movements, even if the formula is superseded. Saved quantities are per base can: each colorant movement, for a repeat or an ordinary tinted line, is the saved `qty_milli` × the new line's can count, so stock matches the formula to the millilitre (SC-004). The new sale uses the normal tint pricing rules.
- Both paths require `survivorOf(formula.base_variant_id)` to equal `itemId`; the repeat source line's variant must have the same survivor. A formula or bill line saved on a variant that was later merged therefore repeats on its survivor instead of failing. Reject any other mismatch with `FORMULA_BASE_MISMATCH` before any bill or stock writes. `tint.repeat.list` returns that survivor as `baseVariant`.
- **Colorant stock**: each colorant movement, for a repeat or an ordinary tinted sale, is posted on `survivorOf(colorant_variant_id)`, because a merged colorant's stock has moved to its survivor; `bill_line_tint` keeps the saved colorant id and name as the snapshot. So the survivor's colorant stock stays exact (SC-004).
- For both tint paths, the server sets the per-can rate from the current shade price, or from the current base price plus the pack charge. The saved tint charge is zero when a shade price applies. Existing discounts still apply, and the base quantity must be a whole number of cans. Snapshot costs use the current colorant survivor’s purchase price.

The guarantees of 001 hold: one transaction (bill, lines, `bill_line_tint` rows, every stock movement including colorants, the sales statistic), idempotent by `clientBillId`, and no rejection for insufficient stock (`negativeStockItems` lists bases and colorants that went below zero).

`bills.cancel` reverses every `sale` movement of the bill, not one per line.

## Owner answers, 2026-11-29 (read-only commands and changed shapes)

| Command              | Input           | Result                                                                                                                                                                                                                         | Error codes |
| -------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `tint.formulas.list` | `{ shadeId }`   | `{ formulas[{ id, baseVariantId, baseName, version, lines[{ colorantVariantId, name, qtyMilli }], createdAt }] }`, newest version first per base can                                                                           | `NOT_FOUND` |
| `items.history`      | `{ variantId }` | `{ events[{ at, kind: "opening" \| "bill" \| "bill_cancel" \| "adjustment" \| "merge" \| "merge_reverse", qtyMilli (signed), billNo, note, variantId }] }`, newest first; includes the events of variants merged into this one | `NOT_FOUND` |

Changed shapes:

- `families.create`, `families.addVariants`: each variant takes an optional `hsnCode` (4, 6 or 8 digits); `variants.update` takes `hsnCode` (or null to clear). The variant returns `hsnCode`. Error `INVALID_FIELD` for any other HSN.
- `import.shades.preview` result gains `unchanged`, `newVersions` and `newShades` counts; `import.shades.commit` returns `{ shadesCreated, formulasCreated }` as before, where `formulasCreated` counts new versions too.
- Built in 002 beyond the first contract: `import.pickFile` (`{}` → `{ path }`) and the optional `excludeErrorRows` on `import.items.commit` and `import.shades.commit`.

## Import and labels

| Command                                          | Input                                                                                   | Result                                                                                                       | Error codes                             |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| `import.items.preview`                           | `{ filePath, mapping? }`                                                                | `{ previewId, rowsOk, errors[{ row, column, message }], duplicateGroups[], missingUnits[] }` (nothing saved) | `UNREADABLE_FILE`, `UNSUPPORTED_FORMAT`, `FILE_TOO_LARGE` (over 10 MB, OI-8) |
| `import.items.commit`                            | `{ previewId }`                                                                         | `{ familiesCreated, variantsCreated }`                                                                       | `PREVIEW_EXPIRED`, `PREVIEW_HAS_ERRORS` |
| `import.shades.preview` / `import.shades.commit` | as above                                                                                | `{ previewId, shadesOk, formulasOk, errors[] }` / `{ shadesCreated, formulasCreated }`                       | as above                                |
| `labels.exportPdf`                               | `{ variantIds[], layout: "sheet65" or "single", kind: "barcode" or "shelf", filePath }` | `{ filePath }`                                                                                               | `WRITE_FAILED`, `NO_ITEMS`              |
| `labels.print`                                   | `{ variantIds[], layout, kind }`                                                        | `{ printed }`                                                                                                | `PRINT_FAILED`                          |
