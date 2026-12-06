# Implementation Plan: Machine-tinted paint

**Branch**: `020-machine-tinted-paint` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/020-machine-tinted-paint/spec.md`, the approved design `docs/superpowers/specs/2026-12-06-machine-tint-design.md` (PR #306), PRD section 5 (FR-TNT-010 to 012), and spec 002's tinting and import as built.

## Summary

Record the tinting machine's final amount on the bill instead of calculating it from a formula. The tint desk offers Plain can, Tinted can and Tint only. A shade is chosen from a brand's list that staff can add to at the counter. The bill line keeps a snapshot of the shade; tint only bills a seeded charge item that never touches stock. The Shades tab gains brand filter, add and last price. The import preview lists the rows to be saved with a tick box per row.

Approach (research D1): extend the bill line with nullable shade columns and mark charge items with a system key; no new bill table. The formula flow of 002 is unchanged and stays reachable only where a formula exists.

## Technical Context

**Language/Version**: TypeScript 5.x (strict), Node.js 22 LTS (unchanged)

**Primary Dependencies**: Unchanged. No new package.

**Storage**: The same SQLite file. One additive migration (the next free number at build time; 0026 if nothing lands first): four nullable columns on `bill_line`, one nullable column on `item_variant`, and the seeded "Tinting" item (data-model.md). No table is rebuilt.

**Testing**: Vitest (core rules test-first; services against in-memory SQLite inside Electron's Node; screen-to-database tests with the real handlers), Playwright for the quickstart scenarios.

**Target Platform**: macOS first; Windows and Linux from the same code.

**Project Type**: desktop-app (pnpm workspace: `packages/core`, `apps/desktop`).

**Performance Goals**: Tinted can with a known shade added in under 20 s (SC-001); missing shade added in 15 s extra (SC-002); last-price lookup under 50 ms at 100,000 bill lines (OI-4); 3,000-row import preview with row results in under 30 s (SC-006, same budget as 002 SC-005).

**Constraints**: Offline; integer paise and thousandths; no saved bill, line or movement changed (bill_line has update and delete triggers: only inserts); stock equals the sum of movements; every table keeps `id`, `business_id`, `shop_id`.

**Scale/Scope**: About 200 shades at first, growing with counter additions to several thousand; roughly 4 new components (tint desk, shade add, Shades tab changes, preview table) and 4 new or changed commands.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Checked against `.specify/memory/constitution.md` v2.1.0 on 2026-12-06.

| Principle | How this plan satisfies it |
| --- | --- |
| I. Saved bill versions never altered | Only new nullable columns; the shade is copied onto the line at save (brand, code, name), so a later rename changes nothing. A test upgrades a database holding old bills and compares them row for row. |
| II. Stock and balances from immutable records | A tinted can writes one `sale` movement per can as today. A line for a system-key item writes none, and cancel writes none because it reverses movements that exist. Stock still equals the sum of movements (existing invariant test, extended). |
| III. Integers | Amounts in paise; the line amount uses the existing rounding in `money.ts`. |
| IV. Offline-first | No network. The last-price lookup reads local bill lines. |
| V. UI-free core | The amount rule, shade code normalisation, selection rules and the machine-tint line builder live in `packages/core`. |
| VI. Test-first | Core tests and bill-writing service tests (tinted save, tint only, cancel, retry) come before code in every milestone. |
| VII. Simplicity and scope | No price list, no formula screen, no machine integration; one column marks charge items and also serves spec 006's delivery charge. The selectable preview is its own milestone and can be dropped alone. |
| VIII. Readable names | Units in names (`amountPaise`, `qtyMilli`); no single-letter names. |
| IX. Small, pure code | Each new screen is a folder with a hook for logic; files and functions stay inside the limits. |
| X. Design consistency | Every new screen checked in System, Light and Dark; "Not returnable" and result chips carry words beside colour. |
| Unconfirmed facts | Tax treatment of tint only, Legal Metrology view, and whether the machine amount includes tax are open items OI-1 to OI-3. |
| Spec conflicts with earlier decisions | Spec 002 FR-014 and FR-015 describe the formula flow and tint charge; this feature adds a flow beside them and leaves them intact (research D7). |

Post-design re-check (2026-12-06): no violations. Complexity Tracking: none needed.

## Project Structure

### Documentation (this feature)

```text
specs/020-machine-tinted-paint/
├── spec.md
├── plan.md              # This file
├── research.md          # D1 to D10, open items OI-1 to OI-5
├── data-model.md        # Columns, the Tinting item, derived values
├── quickstart.md        # Scenarios per milestone
├── contracts/
│   └── ipc-commands.md  # Commands added or changed
├── checklists/
│   └── requirements.md
└── tasks.md             # Work list (next step)
```

### Source Code (repository root)

```text
packages/core/src/
├── tinting/             # machineAmount.ts (rule), shadeCode.ts (normalise), machineTintLine.ts
├── import/              # importSelection.ts (ticked rows, expected keys)
└── (existing money.ts, billing types gain `machineTint` on a bill line input)

apps/desktop/src/main/
├── db/                  # itemSchema.ts (system_key), schema.ts (bill_line columns), seed for the Tinting item
├── repositories/        # TintRepository (add shade, last price), BillRepository (insert the new columns),
│                        # list reads gain `system_key is null` (search source, items, duplicates, import, families)
├── services/
│   ├── BillingService/  # machine-tint lines, no movement for system-key items
│   ├── tinting/         # TintService.addShade, lastMachinePrice
│   └── import/          # preview rows, commit with a selection
└── ipc/                 # commands from contracts/ipc-commands.md
apps/desktop/src/renderer/features/
├── billing/             # TintDesk/ (three choices), ShadeChooser/, MachineAmountField/; TintPicker kept as "Mix by formula"
├── tinting/             # ShadeLibrary/ gains brand filter, add, last price
└── import/              # ImportPreview/ gains PreviewTable/ with tick boxes
apps/desktop/drizzle/    # one migration
```

**Structure Decision**: The same two packages. Every new component and service has its own folder with `constants.ts`, `types.ts` and its tests.

## Milestone Plan

No calendar dates: this is a solo build; date each milestone when it starts. Each milestone is one or two PRs, one concern each, and ends with its quickstart scenario passing.

| # | Milestone | Exit criteria |
| --- | --- | --- |
| M1 | Core rules and schema | Machine amount rule, shade code rule and line builder test-first and green; migration applies to a copy of the demo shop and an older database with every earlier test green; old bills unchanged (SC-005) |
| M2 | Billing and shade commands | Quickstart 1 to 3 pass at service level: tinted can, tint only, plain can, cancel, retry; `tint.shades.add` and `tint.machine.lastPrice` registered |
| M3 | Tint desk screen | Quickstart 1 to 4 pass in the app; SC-001 and SC-002 timed; light and dark checked |
| M4 | Shades tab | Quickstart 5 passes; formula columns hidden when no formula exists |
| M5 | Selectable import preview | Quickstart 6 passes; SC-006 measured; can ship alone |
| M6 | Docs | `docs/onboarding/` guides, demo walkthrough and demo seed updated; specs 003 and 006 wording aligned |

## Complexity Tracking

None. The one structural addition (a system key on items) replaces a larger one (a new item kind that would rebuild a table) and is reused by spec 006.
