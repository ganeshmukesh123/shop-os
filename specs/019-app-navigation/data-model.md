# Data model: App navigation

No table, column or migration. One value in the page's local storage.

## Menu preference

| Field | Where | Values | Default |
|---|---|---|---|
| side menu state | local storage key `shopos.sideMenu` | `"collapsed"`, `"expanded"` | `"expanded"` |

Rules:

- Read once when the app starts; any other value, a missing key, or a storage error reads as `"expanded"` (FR-008).
- Written on every toggle; a failed write is ignored (the menu still toggles for this session).
- Per computer: never synced, never in the shop database (research D2).

State change:

```
            Collapse menu / Ctrl+B
 expanded  ------------------------>  collapsed
           <------------------------
            Expand menu / Ctrl+B
 start: read key -> "collapsed" ? collapsed : expanded
```
