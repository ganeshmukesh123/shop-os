# Tasks: App navigation (collapsible left pane)

**Input**: `specs/019-app-navigation/` (spec.md, plan.md, research.md, data-model.md, contracts/side-menu.md, quickstart.md)

**Tests**: written first, and seen failing, before each implementation task (constitution VI working rule; owner request). Component and hook tests sit in their own folders; `App.test.tsx` for the shell; one Playwright spec for the restart.

**Delivery**: PR 1 (docs: this spec, plan, research, tasks; #304). PR 2 (code: T001-T022), one concern, about 350 changed lines with tests.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story (US1-US4 in spec.md)
- Paths are from the repository root; `renderer/` means `apps/desktop/src/renderer/`

## Phase 1: Setup

- [x] T001 Add `@radix-ui/react-icons` 1.3.2 (owner-approved 2026-12-06, research D1) to `apps/desktop/package.json` with `pnpm --filter @shopos/desktop add @radix-ui/react-icons@1.3.2`; check `pnpm-lock.yaml` changes only for it, and `pnpm audit` adds no advisory
- [x] T002 [P] Add `navRailWidth: "64px"` to `LAYOUT` in `apps/desktop/src/renderer/shared/constants/layout.ts` (research O2)
- [x] T003 [P] Add `nav.collapse` "Collapse menu", `nav.expand` "Expand menu" and `nav.withCount` "{screen}, {count}" to `apps/desktop/src/renderer/shared/text/strings.ts` (contracts/side-menu.md, FR-009)

## Phase 2: Foundational (blocks every story)

- [x] T004 Write `SideMenu.test.tsx` first in `apps/desktop/src/renderer/app/SideMenu/`: expanded, the 5 entries are buttons named Items, New bill, Bills, Tinting, Settings in that order inside `nav` "Main"; the current one has `aria-current="page"` and is the only `solid` one; clicking Bills calls `onNavigate("bills")`; the Items count shows "3 needs correction" (today's behaviour, so the move is safe)
- [x] T005 Move the menu out of `App.tsx` into `apps/desktop/src/renderer/app/SideMenu/SideMenu.tsx` (props `isCollapsed`, `route`, `needsCorrectionCount`, `onNavigate`, `onToggle` in `types.ts` as `ISideMenuProps`; the 5 entries with label and symbol in `constants.ts` as `SIDE_MENU_ENTRIES`; `index.ts`), with one `components/SideMenuEntry/` per entry; `App.tsx` renders `<SideMenu>` and keeps route, count and `Ctrl or Cmd + 1..5`; `<main>` stays at the same place in the tree (research D6). Existing `App.test.tsx` passes unchanged

**Checkpoint**: the app looks and works exactly as before; `App.tsx` is shorter.

## Phase 3: User Story 1 - Collapse the side menu to get room back (P1) MVP

**Goal**: a button folds the menu to a 64 px rail of symbols with tooltips, and unfolds it.

**Independent test**: collapse, check the rail and the wider main area, open Bills from the rail, expand (quickstart scenario 1).

- [x] T006 [P] [US1] Write `useMenuCollapsed.test.ts` first in `apps/desktop/src/renderer/app/useMenuCollapsed/`: starts expanded with empty storage; `toggleMenu()` flips `isMenuCollapsed` both ways
- [x] T007 [P] [US1] Extend `SideMenu.test.tsx` first: collapsed, each entry still has its screen name as accessible name (FR-004) and shows no visible name text; focusing an entry shows a tooltip with its name (research D3); the toggle is named "Collapse menu" when expanded and "Expand menu" when collapsed, and calls `onToggle`; the app name "Shop OS" shows only when expanded
- [x] T008 [US1] Implement `apps/desktop/src/renderer/app/useMenuCollapsed/useMenuCollapsed.ts` (state and `toggleMenu`; `types.ts`, `index.ts`)
- [x] T009 [US1] Implement the collapsed state (FR-001, FR-002, FR-003) in `SideMenu.tsx` and `components/SideMenuEntry/SideMenuEntry.tsx`: width `LAYOUT.navRailWidth`; each entry is the **same element in both states** (one Radix `Button`, only its children and width change), never `Button` swapped for `IconButton`, because a different component type makes React replace the button and the focus is lost (spec edge case); collapsed it shows the entry's symbol (`CubeIcon`, `FilePlusIcon`, `ReaderIcon`, `ColorWheelIcon`, `GearIcon`), `aria-label` = screen name, wrapped in Radix Themes `Tooltip side="right"`; toggle button last, `DoubleArrowLeftIcon` / `DoubleArrowRightIcon`; rail styles in `apps/desktop/src/renderer/app/app.css` with tokens only
- [x] T010 [US1] Wire (FR-003, SC-002) `useMenuCollapsed` into `apps/desktop/src/renderer/app/App/App.tsx`; add to `App.test.tsx` first: collapsing then choosing Bills opens Bills

**Checkpoint**: US1 works by mouse; nothing is remembered yet.

## Phase 4: User Story 2 - The current screen and its warnings stay clear when collapsed (P1)

**Goal**: in the rail the current screen is marked by shape and the Items count is a number with words behind it.

**Independent test**: collapsed, with 3 items needing correction, on Items (quickstart scenario 3).

- [x] T011 [US2] Extend `SideMenu.test.tsx` first (FR-005, FR-006): collapsed, the current entry has `aria-current="page"` and is the only `solid` one; count 3 shows "3" on Items and its accessible name and tooltip are "Items, 3 needs correction"; count 0 shows no count; count 128 shows "99+" and the name says 128 (FR-006, spec edge case)
- [x] T012 [US2] Implement the count on the collapsed Items entry in `components/SideMenuEntry/SideMenuEntry.tsx` with the shared `StatusBadge` (role `warning`, label the number or "99+"; the cap `MAX_SHOWN_COUNT = 99` in `SideMenuEntry/constants.ts`) and the name from `nav.withCount`

## Phase 5: User Story 3 - Collapse and expand by keyboard (P2)

**Goal**: `Ctrl or Cmd + B` toggles; the screen shortcuts still work.

**Independent test**: quickstart scenario 2.

- [x] T013 [US3] Add to `useMenuCollapsed.test.ts` and `App.test.tsx` first: `Ctrl + B` and `Cmd + B` toggle; plain `B` does nothing; collapsed, `Ctrl + 4` opens Bills; `Enter` on the toggle toggles and the focus stays on it; with the focus on Bills, `Ctrl + B` keeps the focus on Bills in both directions (spec edge case); with a dialog open (Items, More, Import), `Ctrl + B` leaves the dialog open with the focus (closes research O1: record the result in `research.md`)
- [x] T014 [US3] Implement (FR-007) the `Ctrl or Cmd + B` listener in `useMenuCollapsed.ts` (window keydown, cleaned up on unmount, `preventDefault` only for the shortcut)

## Phase 6: User Story 4 - The choice is remembered on this computer (P2)

**Goal**: the state survives a restart; default expanded.

**Independent test**: quickstart scenario 5.

- [x] T015 [US4] Add to `useMenuCollapsed.test.ts` first, quoting data-model.md: key `shopos.sideMenu`, values `"collapsed"` and `"expanded"`; `"collapsed"` saved starts collapsed; a missing key, any other value (for example `"yes"`) and a storage error all start expanded; every toggle writes the new value; a failed write still toggles
- [x] T016 [US4] Implement (FR-008) reading and writing in `useMenuCollapsed.ts` (key constant `SIDE_MENU_STORAGE_KEY` in `useMenuCollapsed/constants.ts`; read once on start)
- [x] T017 [US4] Write `apps/desktop/tests/e2e/sideMenu.spec.ts`: launch on a fresh data folder, it opens expanded; collapse, quit, launch on the same data folder, it opens collapsed; then expand, restart, expanded (SC-004)

## Phase 7: Polish and cross-cutting

- [x] T018 [P] Add a test (screen to database, `tests/renderer/integration/sideMenuBill.test.tsx`): on New bill add 2 lines (2 pcs at ₹35.00), toggle 10 times, both lines and ₹70.00 remain (FR-011, SC-003)
- [x] T019 [P] Update `docs/design/design-guidelines.md`: 4.1 App shell lists all five entries (Items, New bill, Bills, Tinting, Settings; Tinting is missing today) and says the left navigation can collapse to a rail of symbols, with the one exception to rule 3 from plan Complexity Tracking (the rail's count is a number; its words are in the tooltip, the accessible name and the expanded menu); 5.3 adds `Ctrl or Cmd + B` "Collapse or expand the menu"
- [x] T020 [P] Update `docs/onboarding/architecture-walkthrough.md` 10.2 Navigation (the `SideMenu` component, `useMenuCollapsed`, the storage key and why it is not in the database) and the renderer file layout; add a "Collapse the menu" row to `docs/onboarding/demo-walkthrough.md`
- [x] T021 Run quickstart scenarios 1 and 3 in the built app in Light and Dark, at desktop width and at a tablet-width window (about 1,024 px; FR-010); print a bill with the menu collapsed and check the print has no menu (spec edge case); screenshot collapsed and expanded for the PR; view in greyscale (SC-005; closes research O2 and O3: record the rail width and what was seen in `research.md`)
- [x] T022 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build && pnpm test:e2e`, `pnpm pr:size`; new code coverage at least 90%

## Dependencies

```
T001-T003 (setup, parallel)
   |
T004 -> T005  (move the menu; app unchanged)
   |
US1 T006-T010   <- MVP
   |-----------------------------.
US2 T011-T012   US3 T013-T014    US4 T015-T017
(SideMenuEntry) (hook listener)  (hook storage; T014 and T016 touch
   |               |              the same file: do them in order)
   `-------+-------'-------------'
        Polish T018-T022
```

US2 depends only on US1's collapsed entry; US3 and US4 depend only on the hook from US1.

## Parallel examples

- Setup: T002 and T003 (different files), after or beside T001.
- US1: T006 (hook test) and T007 (menu test) together.
- After US1: US2 (SideMenuEntry) beside US3 (hook); US4 after US3 (same hook file).
- Polish: T018, T019, T020 together.

## Implementation strategy

1. T001-T005: the menu moved, nothing visible changed; all tests green.
2. US1 (MVP): folding works by mouse.
3. US2: the rail shows the same information as the full menu (needed before shipping, NFR-011).
4. US3, US4: keyboard and memory.
5. Polish, then PR 2 with light and dark screenshots.

All of US1 to US4 ship in the one code PR; the order above is the order of commits inside it.
