# Research: App navigation (collapsible left pane)

Decisions taken for spec 019, each with why and what was rejected. Checked 2026-12-06.

## D1. Symbols: Radix Icons

- **Decision**: `@radix-ui/react-icons` 1.3.2. Items `CubeIcon`, New bill `FilePlusIcon`, Bills `ReaderIcon`, Tinting `ColorWheelIcon`, Settings `GearIcon`; toggle `DoubleArrowLeftIcon` (collapse) and `DoubleArrowRightIcon` (expand).
- **Why**: owner choice (2026-12-06). Same makers and drawing style as Radix Themes, already the app's design system (constitution X). Every needed symbol exists (checked in the 1.3.2 package's file list). MIT licence; peer dependency React 16 to 19 (the app uses 18). It ships an ES module with `sideEffects: false`, so the build keeps only the 7 imported icons, although the package is 4.5 MB on disk.
- **Rejected**: Lucide (larger set, different drawing style); letters in boxes (hard to tell apart, need translating).
- **Practice**: design systems pair with one icon set drawn to match: GitHub Primer with Octicons, Shopify Polaris with Polaris icons. Sources: <https://primer.style/foundations/icons> (GitHub, official), <https://polaris.shopify.com/icons> (Shopify, official), <https://www.radix-ui.com/icons> (official).

## D2. Where the choice is kept: the page's local storage

- **Decision**: local storage key `shopos.sideMenu`, value `"collapsed"` or `"expanded"`; anything else reads as expanded.
- **Why**: the spec asks for per computer, not shop data, no database change. Electron keeps local storage in the user-data folder, which is per computer.
- **Trade-off**: spec 018 PR C moves the page from `file://` to `shopos-app://`, and 018 research O7 showed local storage does not carry across that change. So on the first start after PR C ships, a collapsed menu opens expanded once (FR-008's fallback), and is remembered again after one click. The theme was moved into the database (018 T035) because a wrong theme flashes on every first paint; a menu opening expanded once is harmless.
- **Rejected**: the shop database through new `settings.getSideMenu` and `settings.setSideMenu` commands (two commands in five places, for a value whose loss costs one click; and when 010 syncs settings between counters it would wrongly share one counter's choice with all).
- **Practice**: no reliable published practice found for where an app keeps a per-computer layout choice. (VS Code is not an example of per-computer: its Settings Sync lists UI State among what it can sync.)

## D3. Collapsed names: Radix Themes Tooltip

- **Decision**: wrap each collapsed entry in Radix Themes `Tooltip` (side `right`), content = the screen name (and the count text for Items).
- **Why**: already installed (Themes 3.3.0 uses `@radix-ui/react-tooltip` 1.4.1). Its trigger opens on keyboard focus and closes on blur (checked in the 1.4.1 source: `onFocus` opens unless the focus came from a pointer press), so keyboard users see the name too (US1 scenario 4).
- **Accessible name**: the tooltip is not relied on; each entry keeps an `aria-label` with the screen name (FR-004), because a tooltip is not announced reliably by every screen reader.

## D4. Current screen by shape

- **Decision**: the current entry is `solid`, the others `soft`, as today, plus `aria-current="page"`. In the rail the solid filled square is the shape mark; in a greyscale screenshot it still stands out as the only filled one (SC-005).

## D5. Shortcut `Ctrl or Cmd + B`

- **Decision**: handled in `useMenuCollapsed` on `window` keydown, beside the existing `Ctrl or Cmd + 1..5` listener in `App`.
- **Why**: free in the app today (grep: only `S` in the bill save hook and `1` to `5` in `App`). VS Code uses it to show and hide its primary side bar. Source: <https://code.visualstudio.com/docs/getstarted/userinterface> (Microsoft, official; cited from memory, not re-read on 2026-12-06).
- **Open (O1)**: whether `window` keydown reaches the listener while a Radix dialog is open. Expected yes (the dialog traps focus but does not stop other keys from bubbling), so the behaviour would match `Ctrl or Cmd + 1..5`. Confirm with a test (task), not assumed.

## D6. Screens keep their state when toggled

- **Decision**: only the menu's props change; `<main>` and the screen inside it stay at the same place in the React tree, so React does not remount them. A test types 2 bill lines, toggles 10 times and checks the lines are still there (SC-003).

## Open items

| ID | Question | Answer (2026-12-06) |
|---|---|---|
| O1 | Does `Ctrl or Cmd + B` reach the window listener while a dialog is open? | **Yes.** With Items, More, Import open, `Ctrl + B` folds the menu behind the dialog; the dialog stays open with the focus inside it (`App.sideMenu.test.tsx`). |
| O2 | Does the rail at 64 px fit the 44 px buttons with the app's 110% scaling? | **Yes.** Measured in the built app: menu 200 px expanded, 64 px collapsed (136 px back); the five symbols and the toggle fit, also in a 1,024 px window. |
| O3 | Contrast of the count badge on the rail background, both themes | **First design failed, fixed.** A soft orange badge on the solid blue current entry was hard to read in Light. Now solid and high contrast (`StatusBadge` gained `variant` and `highContrast`), in both states: dark with white text in Light, light with dark text in Dark. Checked by eye in both themes; a measured ratio is still the guidelines' open item. |

Other findings while building:

- **Printing** cannot include the menu: bills and labels are printed from a separate offscreen window in the main process (`main/services/electronRenderer/electronRenderer.ts`) that loads only the bill's HTML. The spec's printing edge case holds by design.
- **Entries no longer move when the menu folds** (owner request, 2026-12-06). At first, folding removed the title, shrank the padding and dropped the stacked count, so the entries jumped up by 31 px or more. Now the title keeps its place ("SO"), the top padding stays, and in the rail the number sits under the symbol in a box one text line tall. Measured in the built app, the entries' top edges are 74, 127, 180, 232, 285 px with no count, and 74, 153, 206, 259, 312 px with a count, the same folded and expanded, in Light and Dark.
- **The expanded count overflowed** (on `main` too, since the menu got a fixed 200 px): "1 Needs correction" spilled past the Items button over the screen. Fixed in this feature, at the owner's choice: the count sits on its own line under the name.
- **The tooltip wraps the entry in both states** (open only when collapsed), because adding a `Tooltip` around the button only when collapsed would also make React replace the button and lose the focus.
