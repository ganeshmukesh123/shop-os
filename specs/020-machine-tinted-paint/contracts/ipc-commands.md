# Contract: commands added or changed by feature 020

Same rules as `specs/001-shop-os-mvp/contracts/ipc-commands.md` and 002: every command returns `{ ok: true, data }` or `{ ok: false, code, message }`; money is integer paise; quantity is integer thousandths; inputs are validated with Zod in the handler.

## Added

| Command | Input | Result | Errors |
| --- | --- | --- | --- |
| `tint.shades.add` | `{ brandId, code, name? }` | `{ shade: { id, brandId, brandName, code, name } }` | `SHADE_EXISTS` (data names the existing shade), `INVALID_SHADE_CODE`, `NOT_FOUND` (brand) |
| `tint.machine.lastPrice` | `{ shadeId, baseVariantId }` (`baseVariantId` is a base variant ID or `"tinting"` for Tint only) | `{ amountPaise, billDate } or null` | `NOT_FOUND` |
| `import.preview.rows` | `{ previewId, offset, limit (at most 200) }` | `{ rows[{ key, rowNumber, label fields, result, isSelectable, startsTicked }], total }` | `PREVIEW_EXPIRED` |

`result` is `new`, `new_version`, `unchanged` or `possible_duplicate`. A row with an error is never returned here; errors stay in `errors[]`.

## Changed

| Command | Change |
| --- | --- |
| `bills.save` | A line may carry `machineTint: { shadeId }` (exclusive with `tint`). For a base can the line's `ratePaise` is the machine amount per can. For Tint only, pass `itemId: "tinting"` (resolved server-side via `system_key = 'tinting'`). A line for the Tinting item requires `machineTint` and writes no stock movement. Amount must be above 0 (`INVALID_MACHINE_AMOUNT`). A system-key item without `machineTint` is refused (`MACHINE_TINT_REQUIRED`). The saved line copies the shade's brand, code and name |
| `bills.get` and the print model | Lines return `tintShade: { brand, code, name } or null` and `isReturnable` |
| `tint.shades.search` | Accepts an optional `brandId` and returns `lastAmountPaise` per shade; results include shades with no formula |
| `import.items.preview` / `import.shades.preview` | Results gain `rowsTotal` and `firstRows[]` (same row shape as `import.preview.rows`) |
| `import.items.commit` / `import.shades.commit` | Input gains `excludeKeys?: string[]`. Unknown keys: `INVALID_SELECTION`. Nothing left to save: `NOTHING_SELECTED`. `excludeErrorRows` stays; the screen always sends true because error rows cannot be ticked |

### Tint-only system-key resolution

Both `bills.save` (`itemId`) and `tint.machine.lastPrice` (`baseVariantId`) accept the shared reserved constant `TINTING_SYSTEM_KEY` (`"tinting"` from `@shopos/core`) and resolve it server-side through the same `system_key = 'tinting'` lookup (`findVariantIdBySystemKey`). Normal variant UUIDs pass through unchanged; the hidden `Tinting` item is never exposed by item search.

## Not changed

`tint.resolve`, `tint.customShade.save`, `tint.formula.saveVersion`, `tint.formulas.list`, `tint.charges.*`.

## Five places per command (Electron skill)

Core schema and type, handler, preload bridge, typed API in the renderer, and this contract. Each task in `tasks.md` names all five.
