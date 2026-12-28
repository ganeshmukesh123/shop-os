# Feature Specification: App navigation (collapsible left pane)

**Feature Branch**: `019-app-navigation`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "A collapsible left navigation pane for the Shop OS desktop app. The left side menu (Items, New bill, Bills, Tinting, Settings) takes a fixed width on every screen; on the counter's smaller screens it takes room from the item table and the bill. The owner wants to collapse it to a narrow rail of icons (each still named for screen readers and in a tooltip) and expand it again, by mouse and by keyboard; the choice is remembered on this computer across restarts. Collapsed or expanded, the current screen stays marked with a word or shape, not colour alone, in light and dark. No new screens, no change to what each screen does, no database change."

**Owner request**: 2026-12-06, from the Items screen redesign (final design "G", step 1 of 3). Design: <https://claude.ai/artifact/3txGHQHYqjhaGBYsfNEh3a> (Final page, the collapsed and expanded side menu). Steps 1 and 2 (row actions under a menu, the Items tools under More) shipped in spec 002 as T102 and T103.

**PRD source**: `docs/reference/PRD.md` NFR-010 (ease of learning), NFR-011 (accessibility: no information by colour alone), NFR-012 (screen text in one place for Hindi later), NFR-013 (devices and screen sizes).

**Depends on**: `001-shop-os-mvp` (the app shell and its side menu), `002-items-variants-tinting` (the Tinting entry and the Items "needs correction" warning). Changes only the shell around the screens: no screen, command, rule or table changes.

## Today

```
+----------+----------------------------------------------+
| Shop OS  |  Items                       [More v][Add]   |
| [Items 3]|  +----------------------------------------+  |
| New bill |  | Name            Unit  Price   Stock    |  |
| Bills    |  | Anchor switch   pcs   ₹35.00    205    |  |
| Tinting  |  +----------------------------------------+  |
| Settings |                                              |
+----------+----------------------------------------------+
  200 px always          what is left for the screen
```

On a 1,280 px counter screen the menu takes about a sixth of the width on every screen, including New bill, where the bill lines need it most.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Collapse the side menu to get room back (Priority: P1)

At the counter the cashier collapses the side menu to a narrow rail. Each screen keeps a symbol in the rail, so the cashier can still switch screens with one click, and the bill or item table gets the freed width.

```
expanded                         collapsed
+----------+------------         +--+-----------------------
| Shop OS  |                     |>>|
| [Items 3]|  Items ...          |[I]3  Items ...   (wider)
| New bill |                     |B |
| Bills    |                     |L |
| Tinting  |                     |T |
| Settings |                     |S |
| [<<]     |                     |  |
+----------+------------         +--+-----------------------
```

**Why this priority**: This is the request: room for the item table and the bill on smaller counter screens.

**Independent Test**: Open the app, collapse the menu, check the main area is wider, switch to Bills from the rail, and expand again.

**Acceptance Scenarios**:

1. **Given** the menu is expanded, **When** the cashier chooses **Collapse menu**, **Then** the menu becomes a narrow rail showing one symbol per screen and the main area widens by at least 120 px.
2. **Given** the menu is collapsed, **When** the cashier chooses a symbol (for example Bills), **Then** that screen opens, exactly as from the expanded menu.
3. **Given** the menu is collapsed, **When** the cashier chooses **Expand menu**, **Then** the full menu with the screen names returns.
4. **Given** the menu is collapsed, **When** the pointer rests on, or the keyboard focus reaches, a symbol, **Then** the screen's name is shown beside it (for example "Bills").
5. **Given** either state, **When** a screen reader reads the menu, **Then** every entry is announced by its screen name ("Bills"), and the collapse button by what it does ("Collapse menu" or "Expand menu").

---

### User Story 2 - The current screen and its warnings stay clear when collapsed (Priority: P1)

Collapsed or expanded, the cashier can tell which screen is open, and a warning on a menu entry (Items: "3 needs correction") is still shown, with a word or number, not colour alone.

**Why this priority**: Without it the rail hides the same information the expanded menu shows, against NFR-011 and constitution X.

**Independent Test**: With the menu collapsed and 3 items needing correction, open Items and check the rail marks Items as current and shows the 3 with its meaning available.

**Acceptance Scenarios**:

1. **Given** the menu is collapsed and New bill is open, **Then** the New bill symbol is marked as the current screen by shape (not only colour), and a screen reader announces it as the current page.
2. **Given** 3 items need correction, **When** the menu is collapsed, **Then** the Items symbol shows "3", and its name and tooltip say "Items, 3 needs correction".
3. **Given** no items need correction, **Then** the Items symbol shows no count.
4. **Given** Light or Dark (or System) is chosen, **Then** the rail, the current-screen mark and the count are readable in both.

---

### User Story 3 - Collapse and expand by keyboard (Priority: P2)

A cashier working by keyboard collapses and expands the menu with one shortcut, and the screen shortcuts keep working in either state.

**Why this priority**: The counter is keyboard first (design guidelines 5.3), but a mouse already does the job, so this follows US1.

**Independent Test**: Press `Ctrl or Cmd + B` twice and check the menu collapses, then expands; press `Ctrl or Cmd + 4` while collapsed and check Bills opens.

**Acceptance Scenarios**:

1. **Given** any screen, **When** the cashier presses `Ctrl or Cmd + B`, **Then** the menu collapses if expanded, or expands if collapsed.
2. **Given** the menu is collapsed, **When** the cashier presses `Ctrl or Cmd + 1` to `5`, **Then** the screens switch exactly as today.
3. **Given** the keyboard focus is on the collapse button, **When** the cashier presses `Enter` or `Space`, **Then** the menu toggles and the focus stays on that button.
4. **Given** the shortcut table in the design guidelines, **Then** it lists `Ctrl or Cmd + B` as "Collapse or expand the menu".

---

### User Story 4 - The choice is remembered on this computer (Priority: P2)

The cashier who prefers the collapsed menu does not have to collapse it again each morning.

**Why this priority**: Without it US1 is a chore repeated at every start, but the feature works without it.

**Independent Test**: Collapse the menu, quit and restart the app, and check it opens collapsed.

**Acceptance Scenarios**:

1. **Given** the cashier collapsed the menu, **When** the app is restarted, **Then** it opens with the menu collapsed.
2. **Given** the app has never been used on this computer, **Then** it opens with the menu expanded.
3. **Given** two computers (counters), **Then** each keeps its own choice; changing it on one does not change the other.

---

### Edge Cases

- The saved choice is missing or unreadable (for example, changed by hand): the menu opens expanded and the app works as normal.
- A dialog is open when `Ctrl or Cmd + B` is pressed: the dialog stays open and keeps the focus. Whether the menu toggles behind it should match what `Ctrl or Cmd + 1` to `5` do with a dialog open (to be checked in the plan, not assumed).
- The focus is on a menu entry when the menu collapses: the focus stays on the same entry (now its symbol), never lost to the page.
- The warning count grows past two digits (for example 128 items need correction): the rail shows a short form (for example "99+") and the name and tooltip give the full number.
- The window is made very narrow: the menu does not collapse by itself; the cashier decides.
- Printing: printed bills and labels never include the menu, in either state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The side menu MUST have two states, expanded (today's menu with screen names) and collapsed (a narrow rail with one symbol per screen), on every screen (US1).
- **FR-002**: A button at the bottom of the menu MUST switch between the two states; its name MUST say what it will do ("Collapse menu" or "Expand menu") (US1, US3).
- **FR-003**: In the collapsed state every entry MUST still open its screen with one click, and MUST show its screen name in a tooltip on pointer rest and on keyboard focus (US1).
- **FR-004**: Every entry MUST keep its screen name as its accessible name in both states (NFR-011).
- **FR-005**: The current screen MUST be marked by shape as well as colour in both states, and announced as the current page to screen readers (US2, NFR-011).
- **FR-006**: The Items "needs correction" count MUST be shown in both states; collapsed, as a number (capped as "99+") under the symbol, with the full text in the name and tooltip (US2). The number without its words is a recorded exception to design guideline rule 3 (plan, Complexity Tracking).
- **FR-007**: `Ctrl or Cmd + B` MUST toggle the menu from any screen; `Ctrl or Cmd + 1` to `5` MUST keep working in both states (US3).
- **FR-008**: The choice MUST be remembered on this computer across restarts, MUST default to expanded, and MUST fall back to expanded when the saved value is missing or unreadable (US4).
- **FR-009**: All new screen text (button names, tooltips) MUST come from the app's one text store, so Hindi can be added later (NFR-012).
- **FR-010**: The menu MUST look right and be readable in Light, Dark and System, at desktop and tablet widths (constitution X, NFR-013).
- **FR-011**: Collapsing or expanding MUST NOT change what any screen does, reload its data, or lose what the cashier has typed (for example, the lines of a bill being made).

### Key Entities

- **Menu preference**: whether the side menu is collapsed or expanded on this computer. One value per computer, kept beside the theme choice; not shop data, not synced, not in the shop's database.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the menu collapsed, the main area is at least 120 px wider than with it expanded, on every screen.
- **SC-002**: From the collapsed rail, the cashier reaches any of the 5 screens in one click or one shortcut, the same count as today.
- **SC-003**: A bill being made keeps all its lines and totals after the menu is collapsed and expanded 10 times.
- **SC-004**: After a restart, the menu opens in the state it was left in, 10 restarts out of 10.
- **SC-005**: In both themes, a person who cannot tell colours apart identifies the current screen and the needs-correction count in the collapsed rail (checked with a greyscale screenshot).
- **SC-006**: Every menu entry and the collapse button are announced by name by a screen reader in both states (automated accessible-name checks pass).

## Assumptions

- The default for a computer that has never chosen is **expanded**, so a new staff member sees the screen names first (NFR-010).
- The choice is per computer, like the theme choice, not per person: the counter has no per-person login until a later feature.
- The menu never collapses by itself on a narrow window; automatic collapse is out of scope.
- `Ctrl or Cmd + B` is free today (only `S` and `1` to `5` are used by the app) and matches the key widely used to show and hide a side panel.
- Symbols come from Radix Icons (`@radix-ui/react-icons`), approved by the owner on 2026-12-06 (CLAUDE.md rule 6) because it matches the Radix look the app already uses. The plan picks one symbol per screen and checks that a clear one exists for Tinting.
- The app name "Shop OS" at the top of the menu is shown in full only when expanded; collapsed, a short "SO" keeps its place so no entry moves up (owner, 2026-12-06). Folding never moves an entry up or down.
- Out of scope: summary tiles, two-line item rows, the base paint × size grid and the Edit family form (a later spec); new screens; reordering the menu.
