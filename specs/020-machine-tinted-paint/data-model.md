# Data model: Machine-tinted paint

Additive only. No table is rebuilt; no saved row is updated. Every table keeps `id`, `business_id`, `shop_id`.

## Changed tables

### `bill_line` (four nullable columns, written only on insert)

| Column | Type | Meaning |
| --- | --- | --- |
| `tint_shade_id` | text, nullable, references `tint_shade` | The shade billed; used for last price |
| `tint_shade_brand` | text, nullable | Brand name as printed on this bill |
| `tint_shade_code` | text, nullable | Shade code as printed |
| `tint_shade_name` | text, nullable | Shade name as printed |

Rules: the four are all set or all null (check). A machine-tint line has them set and `tint_formula_id` null; a formula line is the reverse; a plain line has all null. Machine-tint lines save `is_returnable = 0` and `cost_paise = null`; `unit_price_paise` is the typed machine amount per can. Existing triggers keep `bill_line` immutable.

### `item_variant` (one nullable column)

| Column | Type | Meaning |
| --- | --- | --- |
| `system_key` | text, nullable | Marks a charge item such as `tinting`; unique per business when set; such a variant never tracks stock |

## Seeded rows

One family "Tinting" (kind general) and one variant (display name "Tinting", unit `pcs`, price 0, `system_key = 'tinting'`), inserted by the first-run seed and by the migration for existing shops, and proven equal by a test (research D5). Hidden from search, the Items list, duplicate checks, import matching, family lists and stock lists.

## Unchanged

`tint_shade` keeps its shape. Counter shades use source `library`; the unique index on brand + code (library rows) prevents duplicates. `tint_shade_price`, `tint_formula`, `tint_charge_rule` and the formula flow are untouched.

## Derived values (in `packages/core`)

| Value | Rule |
| --- | --- |
| Shade code | trim, collapse inner spaces, upper-case; 1 to 20 characters |
| Shade name | trim; empty becomes the code; at most 60 characters |
| Machine amount | integer paise above 0; warn when below the can's plain price (tinted can only) |
| Machine-tint line amount | amount per can x quantity, rounded once with the existing rule |
| Is stockless variant | `system_key` is not null |
| Last machine price | latest non-cancelled `bill_line` with the same `tint_shade_id` and base variant: amount and bill date |
| Import selection | saveable rows minus `excludeKeys`; unknown keys refused; empty refused |

## State changes

A bill with a machine-tint line follows the existing bill states (posted, then cancelled once). Cancelling returns each can to stock through the existing reversing movements; a tint-only line has none.
