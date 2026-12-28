# Implementation Plan: App navigation (collapsible left pane)

**Branch**: `019-app-navigation` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-app-navigation/spec.md`

## Summary

The side menu gets a collapsed state: a 64 px rail of Radix Icons symbols with tooltips, toggled by a button at its foot or `Ctrl or Cmd + B`, remembered per computer in the page's local storage. The menu moves out of `App.tsx` into its own `SideMenu` component with a `useMenuCollapsed` hook. Renderer only: no command, service, schema or core change.

```
App (route, needs-correction count, Ctrl/Cmd+1..5)        unchanged
 |-- SideMenu  isCollapsed, route, count, onNavigate, onToggle   NEW
 |    |-- SideMenuEntry x5   name or symbol + tooltip, count     NEW
 |    `-- toggle button      "Collapse menu" / "Expand menu"     NEW
 `-- <main> the screens                                     unchanged
useMenuCollapsed  local storage "shopos.sideMenu" + Ctrl/Cmd+B   NEW
```

Example: the cashier presses `Ctrl + B` on New bill with 2 lines typed. The menu folds to 64 px, the bill table gains 136 px, the 2 lines stay, and the next start opens folded.

## Technical Context

**Language/Version**: TypeScript (strict), React 18

**Primary Dependencies**: Radix Themes 3.3.0 (`Tooltip`, `IconButton`, `Button`, `Badge` through `StatusBadge`); **new**: `@radix-ui/react-icons` 1.3.2 (MIT, owner-approved 2026-12-06; research D1)

**Storage**: the page's local storage, key `shopos.sideMenu` (research D2); no database

**Testing**: Vitest + Testing Library in Electron's Node (component and hook tests beside their code; `App.test.tsx` for the shell), Playwright for Electron (one restart scenario)

**Target Platform**: the Electron desktop app (Mac first, Windows, Linux), desktop and tablet widths

**Project Type**: desktop app, renderer shell

**Performance Goals**: toggling is instant (no data reload, no screen remount; FR-011)

**Constraints**: no inline styles or hex colours; text from `uiText`; light and dark; component 120 lines, file 200

**Scale/Scope**: 1 shell, 5 menu entries, 1 count badge

## Constitution Check

| Principle | Check | Result |
|---|---|---|
| I, II, III Bills, stock, money | Not touched: no write path changes | Pass |
| IV Offline-first | Local only; no network | Pass |
| V Rules in core | No business rule; a UI preference stays in the renderer | Pass |
| VI Test-first | Not a money path; tests still written first (tasks) | Pass |
| VII Simplicity | One small package, approved; no new command or table (D2 rejects the database) | Pass |
| VIII Readable names | `isMenuCollapsed`, `toggleMenu`, `SideMenuEntry` | Pass |
| IX Small, placed | `SideMenu/`, `SideMenuEntry/`, `useMenuCollapsed/` each in its own folder with tests; `App.tsx` shrinks | Pass |
| X Design, light and dark | Radix tokens and props only; current screen by shape and `aria-current`; count as a number; checked in both themes | Pass |

Re-checked after design: no change; no violations to justify.

## Project Structure

### Documentation (this feature)

```text
specs/019-app-navigation/
|-- spec.md
|-- plan.md              this file
|-- research.md          D1-D6, open items
|-- data-model.md        the menu preference
|-- quickstart.md        scenarios to run
|-- contracts/
|   `-- side-menu.md     names, shortcut, storage key, states
|-- checklists/requirements.md
`-- tasks.md             (/speckit-tasks)
```

### Source Code (repository root)

```text
apps/desktop/
|-- package.json                       + @radix-ui/react-icons
`-- src/renderer/
    |-- app/
    |   |-- App/App.tsx                menu moved out; passes props
    |   |-- App/App.test.tsx           + Ctrl/Cmd+B, bill kept, shortcuts
    |   |-- SideMenu/                  NEW: SideMenu.tsx, constants.ts
    |   |   |                          (entries, symbols), types.ts,
    |   |   |                          SideMenu.test.tsx, index.ts
    |   |   `-- components/SideMenuEntry/   NEW: one entry, both states
    |   |-- useMenuCollapsed/          NEW: state, storage, Ctrl/Cmd+B
    |   `-- app.css                    rail styles (tokens only)
    |-- shared/constants/layout.ts     + navRailWidth "64px"
    `-- shared/text/strings.ts         + nav.collapse, nav.expand,
                                         nav.withCount
apps/desktop/tests/e2e/sideMenu.spec.ts   NEW: collapse, restart
docs/design/design-guidelines.md          4.1 shell, 5.3 Ctrl/Cmd+B
docs/onboarding/                          shell section, demo step
```

**Structure Decision**: renderer shell only, in `app/` beside `App` and `ClockWarnings`, which are shell parts too. The hook is shell-only, so it is not in `shared/`.

## Delivery

```
PR 1 docs(019): spec, plan, research, tasks        (this branch)
PR 2 feat(019): collapsible side menu  ~350 lines incl. tests
```

PR 2 stays one concern: it adds the package, extracts the menu and adds the collapsed state together, because extracting without the new state would be a refactor PR with no user value, and the extraction is what keeps `App.tsx` within limits.

## Complexity Tracking

| Departure | Why needed | Simpler alternative rejected because |
|---|---|---|
| Design guideline rule 3 ("every status has a word"): the collapsed rail shows the Items warning as a number ("3", "99+") without the words "needs correction" | The rail is 64 px; the words do not fit beside a symbol | Words in the rail make it as wide as the full menu, which defeats the feature. The words stay one step away: in the tooltip on hover and focus, in the accessible name ("Items, 3 needs correction"), and in the expanded menu. Constitution X's own rule, never colour alone, still holds: the number is the signal, not the colour. Recorded in guidelines 4.1 (T019). |
