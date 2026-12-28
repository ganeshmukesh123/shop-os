# Feature Specification: Machine-tinted paint

**Feature Branch**: `020-machine-tinted-paint`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Record the tinting machine's final amount on the bill for a plain can, a tinted can and tint only, with a shade list per brand that staff can add to, and an import preview where the owner chooses which rows to save."

**PRD source**: `docs/reference/PRD.md` section 5 (paint tinting): FR-TNT-010, FR-TNT-011, FR-TNT-012 (added with this spec), FR-TNT-004, FR-TNT-007, FR-ITM-012. Design and screens: `docs/superpowers/specs/2026-12-06-machine-tint-design.md`, canvas https://claude.ai/artifact/5u1np8UQfTNpWHprFv555M.

**Depends on**: 001 (billing, stock movements, immutable bills), 002 (items, shades, the formula flow stays as it is). Touches 003 (returns of tinted paint) and 006 (a non-stock "charge" item, shared idea).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bill a tinted can with the machine's amount (Priority: P1)

The customer buys paint and has it tinted. The tinting machine shows a price breakdown and a final amount for the whole can. Staff pick the can, pick the shade, type the machine's final amount, and the bill line shows the shade code. This is what staff write by hand today.

**Why this priority**: It is the main paint sale and the shop has no formula per shade to calculate it from.

**Independent Test**: Bill 2 cans of Apex Exterior Emulsion White 4 L, shade AP-7890, machine amount ₹1,845.00 per can. The line is ₹3,690.00, stock of White 4 L falls by 2, and the printed bill shows the shade.

**Acceptance Scenarios**:

1. **Given** a base can, **When** staff choose Tinted can, pick a shade and type the machine amount, **Then** the line uses that amount per can and keeps the shade's brand, code and name on the bill.
2. **Given** the same shade, product and can size was billed before, **Then** the last amount is suggested with its date and staff can change it.
3. **Given** a quantity above 1, **Then** the amount is per can and the line total is amount times quantity.
4. **Given** the line is saved, **Then** the base can leaves stock, colorant stock is not touched, and the line is not returnable by default (FR-TNT-007).
5. **Given** the typed amount is below the plain can price, **Then** a warning shows and staff may still add the line.

---

### User Story 2 - Bill tint only for the customer's own paint (Priority: P1)

The customer brings their own paint and buys only the tinting. Staff pick the brand and shade, type the machine amount, and the bill shows a "Tinting only" line with the shade. No can leaves stock.

**Why this priority**: The shop sells this today; without it staff would bill it outside Shop OS.

**Independent Test**: Bill tint only, shade AP-7895, ₹350.00. The bill total includes ₹350.00 and no stock movement exists for it.

**Acceptance Scenarios**:

1. **Given** Tint only, **When** staff pick a shade and type an amount, **Then** the line is added with no default amount.
2. **Given** the line is saved, **Then** no stock changes, and cancelling the bill writes no stock entry for it.
3. **Given** the line, **Then** it never appears in item search, stock lists or reports of items on hand.

---

### User Story 3 - Bill a plain can (Priority: P1)

A customer buys a can with no tint. Staff choose Plain can and the can is billed at its normal price, as if scanned.

**Why this priority**: The tint desk today offers no plain-can option, so a base paint family row cannot be sold untinted except by barcode.

**Independent Test**: Bill 1 White 4 L plain at ₹1,700.00; stock falls by 1; the line has no shade and can be returned as usual.

**Acceptance Scenarios**:

1. **Given** a base can, **When** staff choose Plain can, **Then** the line uses the can's normal price and no shade is stored.
2. **Given** the line is saved, **Then** it follows normal return rules.

---

### User Story 4 - Pick a shade from the brand's list or add it on the spot (Priority: P1)

Shades belong to a brand (Asian Paints, Birla Opus and others). Staff search the brand's list by code or name. If a shade is missing they add it at the counter with its code and an optional name, and it joins the brand's list for the next customer.

**Why this priority**: The shop has thousands of shades and no complete file; the list must grow while the shop works.

**Independent Test**: Search AP-7890 and find nothing; add it as Sea Green; the next bill finds it.

**Acceptance Scenarios**:

1. **Given** a brand and a search, **Then** matching shades show by code or name.
2. **Given** no match, **Then** staff can add a shade with brand and code (name optional) without leaving the bill.
3. **Given** a code in small letters or with spaces around it, **Then** it is saved in capitals, trimmed, and treated as the same shade.
4. **Given** the brand and code already exist, **Then** the add is refused and the existing shade is shown.
5. **Given** no name, **Then** the code is used as the name.
6. **Given** a shade is renamed later, **Then** bills already saved still show what they showed.

---

### User Story 5 - See and manage the shade list (Priority: P2)

The Tinting screen's Shades tab lists shades by brand with the last price used, can be filtered and searched, and lets the owner add a shade in advance. Formula columns appear only if some shade has a formula.

**Why this priority**: Useful for cleaning up, but billing works without it.

**Independent Test**: Filter to Asian Paints, search 78, add a new shade, and see its last price after a bill.

**Acceptance Scenarios**:

1. **Given** the Shades tab, **Then** it shows brand, code, name and last price, with a brand filter and search.
2. **Given** no shade has a formula, **Then** no formula column or version panel shows.
3. **Given** a duplicate brand and code, **Then** the add is refused with the existing shade named.

---

### User Story 6 - Choose which rows to save from an import (Priority: P2)

When the owner imports items or shades from a file, the preview lists what would be saved with a result per row (New, New version, Unchanged, Possible duplicate) and a tick box on each saveable row. Only ticked rows are saved.

**Why this priority**: A bulk import cannot be edited afterwards, and a count alone hides mistakes. It is independent of the tint flow and may ship alone.

**Independent Test**: Preview a 40-row file, untick 5 rows, save, and see exactly 35 rows saved.

**Acceptance Scenarios**:

1. **Given** a checked file, **Then** the preview shows the first rows, a way to see more, and the result per row.
2. **Given** new rows and new versions, **Then** they start ticked; unchanged rows are disabled; possible duplicates start unticked.
3. **Given** error rows, **Then** they are listed under their errors and cannot be ticked.
4. **Given** select all and clear, **Then** they apply to the whole file, not only the rows drawn.
5. **Given** the save, **Then** only ticked rows are saved, in one step, and the button states the count.
6. **Given** nothing is ticked, **Then** save is off.
7. **Given** the file's data changed since the preview, **Then** the save is refused and the preview must be run again.

---

### Edge Cases

- Machine amount of ₹0 or empty: refused.
- Base can out of stock: flagged, still allowed (as today).
- Amount per can differs between two lines for the same shade: allowed; each line keeps its own amount.
- A tinted can bill is cancelled: the can returns to stock; tint only has no stock to return.
- A shade is merged or deactivated later: old bills keep their printed shade.
- A bill is saved twice by a retry: one bill only.
- The old formula flow still works for shades that have a formula; it is hidden until one exists.
- Dark and light themes both show the tint desk; status always has a word as well as a colour.
- The tint-only line's tax treatment is not yet confirmed (see Assumptions).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The tint desk MUST offer Plain can, Tinted can and Tint only (FR-TNT-010, FR-TNT-011, FR-TNT-012).
- **FR-002**: Plain can MUST bill at the can's normal price with no shade and normal return rules (FR-TNT-010).
- **FR-003**: Tinted can MUST bill the typed machine amount per can, take the base can out of stock, store the shade's brand, code and name on the line and leave colorant stock unchanged (FR-TNT-011).
- **FR-004**: Tint only MUST bill the typed machine amount with no can, no stock change and no cost shown as known (FR-TNT-012).
- **FR-005**: The machine amount MUST be above ₹0.00; an amount below the plain can price MUST warn and MAY be added.
- **FR-006**: The last amount billed for the same shade, product and can size MUST be suggested with its date, from bills that were not cancelled.
- **FR-007**: Machine-tint lines MUST be non-returnable by default (FR-TNT-007).
- **FR-008**: A shade MUST belong to a brand, with a code (up to 20 characters) and a name (up to 60); brand and code are unique, codes are saved trimmed and in capitals, and an empty name uses the code.
- **FR-009**: Staff MUST be able to add a missing shade from the bill and from the Shades tab; it joins the brand's shared list.
- **FR-010**: The shade shown on a saved bill and on its print MUST NOT change when the shade is later renamed, merged or deactivated.
- **FR-011**: The brand MUST default to the can's brand and be changeable.
- **FR-012**: The Shades tab MUST list shades with brand, code, name and last price, filterable by brand and searchable by code or name, and show formula columns only when a shade has a formula.
- **FR-013**: The import preview MUST list the rows that would be saved with a result per row, tick boxes on saveable rows, select all and clear for the whole file, and a save button stating the ticked count (FR-ITM-012).
- **FR-014**: The import save MUST save only ticked rows, in one step, and refuse unknown rows or a changed source (preview expired).
- **FR-015**: Existing bills, the formula flow and tint charge rules of spec 002 MUST keep working unchanged.
- **FR-016**: Each saved machine-tint bill MUST keep stock equal to the sum of its movements, and a retried save MUST NOT create a second bill.

### Key Entities

- **Tint desk choice**: Plain can, Tinted can or Tint only, for one bill line.
- **Shade**: Brand, code, name; shared by all customers of the shop; may have a formula but does not need one.
- **Machine amount**: The tinting machine's final price for one can (or for tint only), typed by staff.
- **Tinting item**: A non-stock charge item used by Tint only lines.
- **Import preview row**: One file row with its result (New, New version, Unchanged, Possible duplicate, Error) and a ticked state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff add a tinted can with a known shade and a suggested amount in under 20 seconds.
- **SC-002**: Staff add a missing shade from the bill with no more than 15 extra seconds and no change of screen.
- **SC-003**: In a trial of 20 tint-only bills, none changes stock and each prints with its shade.
- **SC-004**: 100% of machine-tint lines show the shade on screen and on the printed bill.
- **SC-005**: Bills saved before this feature print identically after it.
- **SC-006**: A 3,000-row import preview shows a result per row, and saving 2,950 ticked rows saves exactly those rows.

## Assumptions

- The machine's final amount is the whole can's price (paint plus tint); paint and tint are not split in reports in this release.
- Colorant stock and per-ml cost are not tracked for machine tint; the machine holds each recipe.
- A tint price list by product and can size is not built; price depends on shade too.
- Shades added at the counter are shared with all staff, not private to a customer.
- Tax treatment of a tint-only line (goods or service) is to be confirmed by the shop's CA in feature 008; keeping it an item lets it carry its own tax code.
- The Legal Metrology view of tinting (research OI-4 of spec 002) is still open.
- The shade file's "Brand" column holds the product name; renaming that heading is a separate change.
- The tint machine's own integration stays out of scope (PRD FR-TNT-009, Later).
