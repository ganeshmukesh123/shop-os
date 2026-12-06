# Contract: side menu (UI)

The shell's menu as tests and screen readers see it. No IPC command is added or changed.

## Entries

| Screen | Shortcut | Symbol | Accessible name (both states) |
|---|---|---|---|
| Items | `Ctrl or Cmd + 1` | `CubeIcon` | "Items", or "Items, 3 needs correction" when the count is 3 |
| New bill | `Ctrl or Cmd + 2` | `FilePlusIcon` | "New bill" |
| Settings | `Ctrl or Cmd + 3` | `GearIcon` | "Settings" |
| Bills | `Ctrl or Cmd + 4` | `ReaderIcon` | "Bills" |
| Tinting | `Ctrl or Cmd + 5` | `ColorWheelIcon` | "Tinting" |

Order on screen stays Items, New bill, Bills, Tinting, Settings (the shortcut numbers are unchanged from today).

- Every entry is a button inside `<nav aria-label="Main">`; the current one has `aria-current="page"`.
- Collapsed: the symbol only, a tooltip with the accessible name on hover and on keyboard focus; the Items count as a number, capped at "99+".
- Expanded: the screen name, and the count badge as today ("3 needs correction").

## Toggle

| State | Button name | Symbol | Shortcut |
|---|---|---|---|
| expanded | "Collapse menu" | `DoubleArrowLeftIcon` | `Ctrl or Cmd + B` |
| collapsed | "Expand menu" | `DoubleArrowRightIcon` | `Ctrl or Cmd + B` |

The button is the last item in the menu; after a click or `Enter`/`Space` the focus stays on it.

## Storage

Key `shopos.sideMenu`, values `"collapsed"` and `"expanded"` (data-model.md).

## Text (uiText)

`nav.collapse` "Collapse menu", `nav.expand` "Expand menu", `nav.withCount` "{screen}, {count}" (the count text is today's `items.needsCorrection` phrase).
