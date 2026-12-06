# Quickstart: App navigation

Run after PR 2 is built. Automated where marked; the rest by hand in `pnpm dev:demo`.

## Prerequisites

`pnpm install`, then `pnpm build` for the end-to-end run, or `pnpm dev:demo` for the hand checks (the demo shop has items needing correction).

## Scenario 1: collapse gives the screen room (US1, SC-001)

1. Open New bill. Note the bill table's width.
2. Click **Collapse menu**.
3. Expected: the menu is a narrow rail of 5 symbols and the toggle; the table is at least 120 px wider. Hover Bills: the tooltip says "Bills". Click it: Bills opens. (O2: measure the rail; it should be about 64 px.)

## Scenario 2: keyboard (US3)

1. Press `Ctrl or Cmd + B`: the menu collapses. Press it again: it expands.
2. Collapse, then press `Ctrl or Cmd + 4`: Bills opens.
3. Tab to the toggle and press `Enter`: it toggles, and the focus stays on it.
4. Open a dialog (Items, More, Import) and press `Ctrl or Cmd + B` (O1): the dialog stays open with the focus.

Automated: `App.test.tsx`.

## Scenario 3: current screen and count, light and dark (US2, SC-005)

1. In the demo shop (items need correction), collapse the menu, open Items.
2. Expected: the Items symbol is the only filled one and shows the count; its tooltip says "Items, N needs correction".
3. Switch Settings, Theme to Dark, then Light; take a screenshot of each and view it in greyscale: the current entry and the count are still clear (O3).
4. Make the window about 1,024 px wide (tablet width) and repeat steps 2 and 3 (FR-010).
5. With the menu collapsed, print a bill: the print has no menu.

## Scenario 4: the bill keeps its lines (FR-011, SC-003)

1. On New bill add 2 lines (for example 2 pcs Anchor switch 6A at ₹35.00).
2. Press `Ctrl or Cmd + B` 10 times.
3. Expected: both lines and the ₹70.00 total are still there.

Automated: `App.test.tsx`.

## Scenario 5: remembered after restart (US4, SC-004)

1. Collapse the menu, quit and start the app again: it opens collapsed.
2. Expand it, restart: it opens expanded.
3. On a fresh data folder: it opens expanded.

Automated: `tests/e2e/sideMenu.spec.ts` (two launches on one data folder).
