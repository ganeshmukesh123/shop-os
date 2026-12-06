# Machine tint: design for spec 020

Status: draft for the owner's approval. Nothing is built. Next steps after approval: PRD lines, `/speckit-specify` for `specs/020-machine-tinted-paint`, then plan and tasks.

Screens (Claude Design canvas, nine artboards): https://claude.ai/artifact/5u1np8UQfTNpWHprFv555M

## 1. Why

The shop's tinting machine holds every shade's colorant recipe and prints the price (with a breakdown). Today, without Shop OS, staff write the machine's final amount on the bill with the shade code. Spec 002 assumes the opposite: a stored formula for every shade and a fixed tint charge per can size. The owner says the shop has no formula for each shade and that the tint price varies by shade, can size and paint type. Shop OS must record what the machine says, the way the paper bill does.

Three customers:

| # | Customer | Bill line |
|---|---|---|
| 1 | Shade only, own paint | tint only: shade + machine amount, no can |
| 2 | Shade and can | tinted can: base can + shade, machine amount for the whole can |
| 3 | Can only | plain can at the normal price |

## 2. Goals, non-goals, anti-goals

Goals
- One tint desk with three choices: Plain can, Tinted can, Tint only.
- The machine's final amount is typed; nothing is calculated from a formula or a charge table.
- Shades are chosen from a list per brand, and staff can add a missing shade at the counter.
- The shade (brand, code, name) is printed on the bill and can never change on a saved bill.
- The import preview lists what would be saved, with a tick box per row.

Non-goals
- No colorant stock, formula or per-ml cost tracking for machine tint. The machine owns the recipe.
- No tint price list (product x can size). The owner showed that price depends on shade too, so such a list gives wrong defaults.
- No split of paint and tint amounts in reports (later, additive).
- No tinting machine integration (PRD out of scope; FR-TNT-009 stays Later).
- No change to the formula flow of spec 002. It stays, hidden until a shade has a formula.

Anti-goals (a failure even if it works)
- Staff typing more than they do on paper today.
- Any change to a saved bill, or stock that no longer equals the sum of movements.

## 3. Decisions the owner made

| Topic | Decision |
|---|---|
| Final amount | The machine's whole-can amount (paint + tint), typed. Final amount only for now |
| Tint without a can | Included (customer's own paint), no stock change |
| Price source for a tinted can | Typed from the machine; the last amount used for the same shade, product and can size is suggested, with its date |
| Shade choice | A list per brand; staff add a missing shade on the spot |
| Tint only price | Always typed, no default |
| Import preview | A tick box per row chooses what to save |

## 4. Approaches considered

| Approach | Verdict |
|---|---|
| A. Extend the bill line: shade snapshot columns plus a "not stocked" item for tint only | **Chosen** |
| B. A separate machine-tint table joined to the bill line | Rejected: one more table, more joins to print, and tint only still needs a non-stocked item |
| C. A bill line with no item for tint only | Rejected: needs `bill_line` rebuilt, and bill lines are immutable |
| Price list product x can, then override | Withdrawn: ignores shade |
| Staff type only the code, no list | Rejected by the owner (hybrid list chosen) |

Recommendation recorded: A. Why: smallest change that keeps saved bills immutable and stock honest. Trade-off: the bill line gains tint-specific columns used by some lines only. Industry practice: none found; not claimed.

## 5. The design

### 5.1 Tint desk (billing)
Three choices, as in the screens (artboards 01 to 05).

- Plain can: the variant's normal price. Returnable as usual. No shade stored.
- Tinted can: pick brand (defaults to the can's brand), pick or add a shade, type the machine amount for one can, quantity. One base can per quantity leaves stock (a `sale` movement, as today). The line is not returnable.
- Tint only: pick brand and shade, type the machine amount, quantity. The line uses a seeded non-stocked item "Tinting" and writes no stock movement. Not returnable.

Checks (core rule, tests first)
- Amount must be above ₹0 (the database allows 0; the rule does not).
- Amount below the plain can price: warn, allow (tinted can only).
- Base can out of stock: flag, allow (existing behaviour).
- Amount and quantity are integer paise and thousandths; the line amount uses the existing rounding in `money.ts`.

Last-used suggestion: read from non-cancelled bill lines with the same shade, base variant and brand. Nothing is written to `tint_shade_price` (the formula flow treats that table as authoritative).

### 5.2 Shades
- Shades keep the existing `tint_shade` shape (brand, code, name). A shade added at the counter is saved with source `library` so the existing unique index on brand + code applies. The source value `counter` is not added (it would rebuild the table because of the enum check). Code is trimmed and upper-cased. Name is optional and defaults to the code (the column requires 1 to 60 characters).
- New IPC command `tint.shades.add` (brand, code, optional name); an existing brand + code returns the existing shade's name in the error.
- Shades tab on the Tinting screen (artboard 07): brand filter, search, "+ Add shade", columns Brand, Code, Name, Last price, Formula. The Formula column and version panel appear only when some shade has a formula. The Tint charges tab stays and is labelled "formula flow".

### 5.3 Data (additive migration)
- `bill_line`: nullable text columns `tint_shade_brand`, `tint_shade_code`, `tint_shade_name`, copied at save time (like `item_name_snapshot`). Names are the builder's call. A saved bill never reads the live shade.
- `item_variant`: a flag for "not stocked" (builder names it). A sale or cancel of such a variant writes no movement. Reads that list items (search, Items list, duplicates, import, history, families) exclude it. The same flag serves "Delivery charge" in spec 006 (update 006 task T008).
- `bill_line.is_returnable = 0` and `cost_paise = null` for machine-tint lines (cost unknown, not base cost alone, so margins are not overstated).
- Seeded "Tinting" item: created by the seed, not by staff.
- Old bills are untouched; a test upgrades a database that has old bills and compares them byte for byte.

### 5.4 Bill and print
Under the line: "Shade: Asian Paints AP-7890" and, on screen, a "Not returnable" word (not colour alone). Printed bills stay light (artboard 06).

### 5.5 Import preview with selection (artboards 08 and 09)
- The preview lists the rows to be saved (first rows, "Show more"), with the result per row: New, New version, Unchanged; for items, Possible duplicate.
- A tick box per row, a select-all with a count, and the save button states the count. Unchanged rows are disabled. Possible duplicates start unticked. Error rows are listed under "Rows with errors" and cannot be selected.
- Contract change: the save command currently takes only a preview id. It must also take the chosen row keys and verify each against the stored preview; unknown keys are rejected. Saving a subset is still one transaction.
- Ticks are lost if a new file is chosen.
- Out of scope here: renaming the shade file's confusing "Brand" column (it holds the product name). Raise separately.

## 6. Constraints (constitution)
Saved bills are immutable (additive columns only); bill, lines and movements in one transaction; stock equals the sum of movements; money in paise; business rules in `packages/core`; tests first for core and anything that writes bills or stock; docs and `docs/onboarding/` updated with each flow change.

Tests (first): tint-only save writes no movement and cancel writes none; tinted can writes one movement per can; stock still equals the sum of movements; same bill id twice adds nothing; price rule cases; counter shade add and duplicate; old-bill upgrade; screen-to-database test through real handlers; import saves only ticked rows.

## 7. Size and delivery
This is a project: several PRs, one concern each, bottom up.
1. Docs: PRD lines FR-TNT-010 to FR-TNT-012 and `specs/020-machine-tinted-paint` (spec, plan, research, tasks). Docs only.
2. Core price rule, then schema migration and repositories.
3. Billing service and IPC.
4. Tint desk screen.
5. Shades tab and `tint.shades.add`.
6. Selectable import preview (independent; can ship or be dropped alone).
7. Onboarding guides and quickstart.

Spec 020 depends on 002 (and 001 billing). 019 is taken by the side-menu work.

## 8. Open items (to record in research.md, not stated as fact)
- Tax treatment of a tint-only line (service or goods) is for the shop's CA (feature 008). Keeping it an item lets it carry its own tax code later.
- Legal Metrology view of tinting (existing OI-4).
- Whether the machine's amount already includes tax in the owner's practice.
- The wording of the PRD lines, and numbering in the PRD, are proposals.

## 9. Calls made without the owner (please check)
- Brand defaults to the can's brand.
- Amount below the plain can price warns and does not block.
- Machine-tint lines are not returnable.
- Counter-added shades are shared library shades, not private to a customer.
- A possible duplicate starts unticked in the import preview.
- The preview lists the first rows with "Show more"; select-all covers the whole file.
- The Tint charges tab stays, labelled "formula flow".
- Light mode only drawn; dark mode is checked during build (design guidelines).
- Names of new columns and the flag.

## 10. Left to the builder
Exact column and flag names, how the seeded item is created, how many preview rows are drawn, key format for preview rows, error texts and wording (kept in the one strings file), and the order of tasks.
