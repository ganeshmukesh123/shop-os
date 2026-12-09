# Shop OS: Code Walkthroughs, Click to Database (for new joiners)

This document follows every use case **through the code**: from the button
the user presses, through each function in order, to the SQLite row or the
printer, and back to what the screen shows. For each one it lists **every
case**: the normal path, the user cancelling, bad input, and each error the
code can raise.

Read `architecture-walkthrough.md` first for the layers and modules. This
document assumes you know what a service and a repository are.

**Version.** Checked against `main` at commit `0d22b1a` (5 December 2026).
Line numbers drift as code changes; if a line has moved, search for the
function name. `README.md` in this folder says when to update this document.

**Path shorthand** used everywhere below:

| Short      | Full path                    |
| ---------- | ---------------------------- |
| `core/`    | `packages/core/src/`         |
| `main/`    | `apps/desktop/src/main/`     |
| `preload/` | `apps/desktop/src/preload/`  |
| `ui/`      | `apps/desktop/src/renderer/` |

**Layer tags** in the step lists:

```
[UI]   React, in the sandboxed page        [IPC]  the bridge and handler
[SVC]  service in the main process         [REPO] repository / SQL
[CORE] pure rule in @shopos/core           [OS]   Electron / OS / disk
```

The worked example, as in the main guide:

```
Bill C1/26-27/000123
1  Copper wire 1.5 sq mm  2.5 metre x ₹120.50 - ₹1.25 = ₹300.00
2  MCB 16A                3 pcs     x ₹183.20         = ₹549.60
   Lines ₹849.60   round off +₹0.40   Grand total ₹850.00   Cash
```

---

## Contents

| #                                                                         | Use case                                                       | Screen          |
| ------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------- |
| [W0](#w0-the-ipc-hop-every-command-takes-it)                              | The IPC hop (every command takes it)                           | all             |
| [W1](#w1-start-the-app)                                                   | Start the app                                                  | none            |
| [W2](#w2-switch-screens)                                                  | Switch screens                                                 | nav             |
| [W3](#w3-list-search-and-filter-items)                                    | List, search and filter items                                  | Items           |
| [W4](#w4-add-an-item)                                                     | Add an item                                                    | Items           |
| [W5](#w5-edit-an-item)                                                    | Edit an item                                                   | Items           |
| [W6](#w6-deactivate-or-reactivate-an-item)                                | Deactivate or reactivate an item                               | Items           |
| [W7](#w7-adjust-stock)                                                    | Adjust stock                                                   | Items           |
| [W8](#w8-find-an-item-and-add-it-to-the-bill)                             | Find an item and add it to the bill                            | New bill        |
| [W9](#w9-change-lines-discounts-customer-payment-clear)                   | Change lines, discounts, customer, payment; clear              | New bill        |
| [W10](#w10-draft-autosave)                                                | Draft autosave                                                 | New bill        |
| [W11](#w11-recover-a-bill-after-a-crash)                                  | Recover a bill after a crash                                   | New bill        |
| [W12](#w12-save-the-bill)                                                 | **Save the bill**                                              | New bill        |
| [W13](#w13-print-the-bill)                                                | **Print the bill**                                             | Saved bill      |
| [W14](#w14-save-the-bill-as-a-pdf)                                        | Save the bill as a PDF                                         | Saved bill      |
| [W15](#w15-start-the-next-bill)                                           | Start the next bill                                            | Saved bill      |
| [W16](#w16-load-and-save-settings)                                        | Load and save settings                                         | Settings        |
| [W17](#w17-choose-the-backup-folder)                                      | Choose the backup folder                                       | Settings        |
| [W18](#w18-back-up-now)                                                   | Back up now                                                    | Settings        |
| [W19](#w19-automatic-backup-and-backup-on-quit)                           | Automatic backup, and backup on quit                           | none            |
| [W20](#w20-restore-a-backup)                                              | **Restore a backup**                                           | Settings        |
| [W21](#w21-the-database-is-damaged-at-start-up)                           | The database is damaged at start-up                            | none            |
| [W22](#w22-clock-and-time-zone-warnings)                                  | Clock and time-zone warnings                                   | all             |
| [W23](#w23-change-the-theme)                                              | Change the theme                                               | Settings        |
| [W24](#w24-find-a-past-bill-reprint-it-cancel-it)                         | Find a past bill, reprint it, cancel it                        | Bills           |
| [W25](#w25-the-page-tries-to-leave-open-a-window-or-ask-for-a-permission) | The page tries to leave, open a window or ask for a permission | none            |
| [W26](#w26-create-a-family-and-its-variants)                              | Create a family and its variants                               | Items           |
| [W27](#w27-add-variants-to-a-family)                                      | Add variants to a family                                       | Items           |
| [W28](#w28-the-bill-search-index-itemssearch)                             | The bill search index (`items.search`)                         | New bill        |
| [W29](#w29-choose-a-variant-from-the-grid)                                | Choose a variant from the grid                                 | New bill        |
| [W30](#w30-scan-a-barcode-on-the-bill)                                    | Scan a barcode on the bill                                     | New bill        |
| [W31](#w31-search-names-and-barcodes-of-an-item)                          | Search names and barcodes of an item                           | Items           |
| [W32](#w32-other-units-sell-wire-by-the-roll)                             | Other units: sell wire by the roll                             | Items, New bill |
| [W33](#w33-merge-two-items-that-are-the-same)                             | Merge two items that are the same                              | Items           |
| [W34](#w34-reverse-a-merge)                                               | Reverse a merge                                                | Items           |
| [W35](#w35-tint-a-can-on-the-bill)                                        | **Tint a can on the bill**                                     | New bill        |
| [W36](#w36-repeat-a-customers-shade)                                      | Repeat a customer's shade                                      | New bill        |
| [W37](#w37-tinting-screen-charges-shades-and-formula-versions)            | Tinting screen: charges, shades and formula versions           | Tinting         |
| [W38](#w38-import-items-from-a-file)                                      | Import items from a file                                       | Items           |
| [W39](#w39-import-shades-from-a-file)                                     | Import shades from a file                                      | Items           |
| [W40](#w40-print-shelf-labels)                                            | Print shelf labels                                             | Items           |
| [W41](#w41-an-items-history)                                              | An item's history                                              | Items           |
| [W42](#w42-data-issues)                                                   | Data issues                                                    | Items           |

---

## W0. The IPC hop (every command takes it)

Every walkthrough below says "→ IPC `name`". This is what happens in that
arrow, every time. Example: `call("bills.print", { id, target: "receipt" })`.

```
[UI]  ui/shared/api/api.ts:15        call(name, input)
        |  :19  fn = window.shopos[name]
        v
[IPC] preload/bridge.ts               buildShopOsApi: one function per
        |                             COMMAND_NAMES entry
        |  ipcRenderer.invoke("shopos:invoke", name, input ?? {})
        v
[IPC] main/ipc/index.ts:39            ipcMain.handle(CHANNEL, ...)
        |  :40  isTrustedSender(summarizeSender(event), trustedUrls)
        |         no  -> log scheme+host only (:21)
        |                return {ok:false, INTERNAL, "Command refused"}
        |  :45  name in COMMAND_NAMES?
        |         no  -> {ok:false, INTERNAL, "Unknown command"}
        |  :48  handlers[name](input)
        v
[IPC] main/ipc/command.ts:30          cmd(schema, run)
        |  :36  input = schema.parse(raw)       (Zod)
        |  :37  data  = await run(input)        (the service)
        |  :38  catch -> toFailure (:7)
        v
      Result {ok:true, data} | {ok:false, code, message, details?}
        |
        v
[UI]  ui/shared/api/api.ts:27         ok   -> return data
                                :28   else -> throw ApiError(code, msg)
```

The sender check (`main/ipc/senderPolicy/senderPolicy.ts:24`) accepts a
command only from the **main frame** showing a **trusted page**: the app's
own `index.html`, or the Vite dev server in `pnpm dev`. The address is parsed
and compared by scheme, host and path, never by text prefix. The trusted list
comes from `main/app/appConfig.ts:63` (`listTrustedPageUrls`).

**Cases that apply to every command** (not repeated below):

| Case                                 | Where                         | What the caller gets                                                                                       |
| ------------------------------------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Sent from an iframe or another page  | `ipc/index.ts:40`             | `INTERNAL` "Command refused"; main logs `Refused a command from an untrusted sender: https://evil.example` |
| Name not in the contract             | `ipc/index.ts:45`             | `INTERNAL` "Unknown command"                                                                               |
| Input fails the Zod schema           | `command.ts:36` → `toFailure` | `INVALID_FIELD`, every Zod message joined by `; `                                                          |
| Service throws `CoreError`           | `toFailure`                   | that `code`, `message`, `details`                                                                          |
| Anything else throws (SQLite, a bug) | `toFailure`                   | `INTERNAL` "Something went wrong. Nothing was lost; please try again."; full error in the main log         |

**Where a handler lives.** `main/ipc/handlers.ts:164` `createHandlers` joins
seven groups into one map, one handler per contract command:

| Group                   | File                               | Commands                                                                                                    |
| ----------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Items (001)             | `handlers.ts:108`                  | `items.list/create/update`, `stock.adjust`                                                                  |
| Items list (021)        | `itemListHandlers.ts`              | `items.counts`, `items.listRows`                                                                            |
| Bills                   | `handlers.ts` `createBillHandlers` | `bills.*`                                                                                                   |
| System                  | `systemHandlers.ts`                | `backup.*`, `settings.get/update/clockCheck`, `system.pick*`                                                |
| Families (002)          | `familyHandlers.ts`                | `catalogue.*`, `families.*`, `variants.update/setActive/setConversions`, `items.search`                     |
| Merge and codes (002)   | `mergeHandlers.ts`                 | `items.lookupBarcode/checkDuplicates/merge*/history`, `exceptions.*`, `variants.setBarcodes/setSearchNames` |
| Tinting (002)           | `tintHandlers.ts`                  | `tint.*`                                                                                                    |
| Import and labels (002) | `importLabelHandlers.ts`           | `import.*`, `labels.*`                                                                                      |

`settings.getTheme` and `settings.setTheme` sit at the end of
`createHandlers` itself (`handlers.ts:174`).

`call` never returns a failure: it **throws** `ApiError`. So every screen
wraps calls in `try/catch` (or `.catch`) and usually shows a toast.

---

## W1. Start the app

**Trigger:** the shopkeeper double-clicks Shop OS.

### Main process

| #   | Tag  | Code                                                    | What happens                                                                                                                                                                                                                                                                     |
| --- | ---- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | OS   | `main/index.ts`                                         | `applyUserDataOverride` (tests set `SHOPOS_USER_DATA`), then `startApp(realElectron, readAppConfig(...))`                                                                                                                                                                        |
| 2   | SVC  | `main/app/appConfig.ts:38`                              | Works out paths: `userData/shopos.sqlite` (packaged), `shopos-dev.sqlite` (dev) or `shopos-demo.sqlite` (`pnpm dev:demo`)                                                                                                                                                        |
| 3   | OS   | `main/app/startApp.ts:128`                              | `registerQuitHooks` first (W19), then `app.whenReady()`                                                                                                                                                                                                                          |
| 4   | REPO | `startApp.ts:95` `openShopDatabase`                     | `mkdir` the data folder                                                                                                                                                                                                                                                          |
| 5   | REPO | `main/db/startupSafety.ts:34` `openCheckedSqlite`       | Opens the file, runs `PRAGMA integrity_check`; not `ok` → `DATABASE_CORRUPT` (W21). Then WAL + foreign keys                                                                                                                                                                      |
| 6   | REPO | `startupSafety.ts:79` `needsPreMigrationBackup`         | True when the file has tables **and** the newest migration in `drizzle/meta/_journal.json` is newer than the newest row in `__drizzle_migrations`                                                                                                                                |
| 7   | REPO | `startupSafety.ts:102` `backupBeforeMigrating`          | If 6 is true: `sqlite.backup()` to `pre-migration-backups/shopos-pre-migrate-YYYYMMDD-HHMMSS.sqlite`, keep newest 5                                                                                                                                                              |
| 8   | REPO | `main/db/connection.ts:36` `migrateConnection`          | Foreign keys off, Drizzle migrations in one transaction, `foreign_key_check` before COMMIT (`migrateValidated.ts:33`), foreign keys on                                                                                                                                           |
| 9   | REPO | `main/db/seed.ts:19` `ensureSeed`                       | First run, in one transaction: profile row, "Shop floor" location, the catalogue's system rows (`catalogueSeed.ts:45`: attributes, units, price tiers) and the lookup rows (`lookupSeed.ts:58`: movement types, the "Tinted returns" location). Returns `ICtx`                   |
| 9a  | SVC  | `startApp.ts:106` → `main/app/demoData/seedDemoShop.ts` | Dev only: when `seedsDemoData` (`appConfig.ts:45`: dev server **and** `SHOPOS_DEMO_DATA=1`), a database with no items is filled through the services: catalogue, families, items, codes, stock, tints, 8 bills, 1 draft. It runs before step 10, so the search index includes it |
| 10  | SVC  | `startApp.ts:61` `buildServices`                        | `rebuildItemSalesStats` (90-day sales for search ranking), then `SearchService` builds its in-memory index (W28). Then the 001 services and the 002 ones: catalogue, families, barcodes, data issues, duplicates, merges, variant codes, tints, imports, history, labels         |
| 11  | OS   | `main/app/securityHeaders.ts:13`                        | Content-Security-Policy on every response                                                                                                                                                                                                                                        |
| 12  | OS   | `main/app/permissionPolicy/permissionPolicy.ts`         | Every permission request (camera, microphone, notifications...) answered **no**                                                                                                                                                                                                  |
| 13  | IPC  | `main/ipc/index.ts:31` `registerIpc`                    | Registers the one channel with the trusted page list                                                                                                                                                                                                                             |
| 14  | OS   | `main/app/mainWindow.ts:33` `createMainWindow`          | Sandboxed, isolated window; deny `window.open`; check `will-navigate` and `will-redirect`; load `index.html`                                                                                                                                                                     |
| 15  | SVC  | `main/app/backupLifecycle.ts:23`                        | Backup timer, every 15 minutes (W19)                                                                                                                                                                                                                                             |

### Renderer (the page loads)

| #   | Tag | Code                                   | What happens                                                                                     |
| --- | --- | -------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 16  | UI  | `ui/app/main.tsx`                      | `<ThemeProvider><ToastProvider><App/>`                                                           |
| 17  | UI  | `ui/shared/theme/useThemeController`   | Reads the saved theme from `localStorage` on the first render (W23)                              |
| 18  | UI  | `ui/app/App/App.tsx:17`                | Route starts at `"bill"`, so `NewBillScreen` mounts                                              |
| 19  | UI  | `App.tsx:19` → `useClockWarnings`      | IPC `settings.clockCheck` (W22)                                                                  |
| 20  | UI  | `App.tsx:42`                           | IPC `items.list {needsCorrection:true, limit:1}` → `total` → "N Needs correction" badge on Items |
| 21  | UI  | `NewBillScreen.tsx:49` `loadDraftForm` | IPC `bills.draft.load` → recovery dialog if a draft has lines (W11)                              |
| 22  | UI  | `RoundOffLine/useRoundedTotal.ts:13`   | IPC `settings.get` → is rounding on?                                                             |
| 23  | UI  | `NewBillScreen.tsx:57`                 | When ready, focus moves to the search box                                                        |

```
startApp
  whenReady -> open+check DB -> pre-migration copy? -> migrate -> seed
            -> demo seed (pnpm dev:demo only)
            -> services -> CSP -> permissions -> IPC -> window -> timer
window loads
  App: clockCheck, negatives     NewBill: draft.load, settings.get
```

### All cases

| Case                                         | What happens                                                                                | User sees                                                                          |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Normal start                                 | as above                                                                                    | New bill screen, cursor in search                                                  |
| First ever start                             | step 9 seeds "My Shop", series C1                                                           | empty New bill screen                                                              |
| First `pnpm dev:demo` start                  | step 9a fills the empty `shopos-demo.sqlite` ([`demo-walkthrough.md`](demo-walkthrough.md)) | a demo shop; "Unsaved bill found" (W11)                                            |
| Later `pnpm dev:demo` start                  | step 9a sees items and writes nothing                                                       | the demo shop as you left it                                                       |
| A demo seed step fails                       | earlier steps stay committed; `handleStartFailure`                                          | error box, exit 1; delete the demo database file                                   |
| New version with a pending migration         | step 7 copies the DB, then migrates                                                         | nothing extra                                                                      |
| A migration fails                            | Drizzle rolls back; `handleStartFailure` (`startApp.ts:111`)                                | error box "Shop OS could not start", app exits (code 1); DB unchanged, copy exists |
| DB damaged                                   | step 5 throws `DATABASE_CORRUPT`                                                            | W21                                                                                |
| Any other start error (disk not writable)    | `handleStartFailure`                                                                        | error box, exit 1                                                                  |
| macOS: last window closed, dock icon clicked | `activate` handler (`startApp.ts`)                                                          | a new window                                                                       |

---

## W2. Switch screens

**Trigger:** click **Items / New bill / Bills / Tinting / Settings**, or press
Ctrl/Cmd + 1 (Items), 2 (New bill), 3 (Settings), 4 (Bills), 5 (Tinting).

| #   | Tag | Code                    | What happens                                                              |
| --- | --- | ----------------------- | ------------------------------------------------------------------------- |
| 1   | UI  | `ui/app/App/App.tsx:67` | Button `onClick` → `setRoute(route)`                                      |
| 1b  | UI  | `App.tsx:22-40`         | Or: `keydown` with Ctrl/Cmd and `1` to `5` → `preventDefault`, `setRoute` |
| 2   | UI  | `App.tsx:87-91`         | The old screen **unmounts**, the new one mounts with fresh state          |
| 3   | UI  | `App.tsx:42`            | Effect on `[route]`: IPC `items.list` to refresh the negatives badge      |
| 4   | UI  | `App.tsx:19`            | `useClockWarnings(route)` runs the clock check again (W22)                |

| Case                            | What happens                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Leave New bill with lines typed | The screen unmounts; the draft was already autosaved (W10). Come back → recovery dialog (W11)                   |
| Leave the saved-bill view       | The saved bill is forgotten; coming back shows an empty New bill screen. Reprint it from the Bills screen (W24) |
| Badge query fails               | `.catch(() => {})`: badge keeps its last value                                                                  |
| Another key with Ctrl (Ctrl+S)  | Not in the map; App ignores it (New bill handles Ctrl+S, W12)                                                   |

---

## W3. List, search and filter items

**Trigger:** open Items; choose a tile ("All active items", "Needs correction",
"Families", "Inactive"); type in "Search items by name" (spec 021 US1).

```
ItemTiles --choose--> chosenTile --+
search box ---------> query -------+--> useItemRows --> items.listRows
                                                   +--> useItemCounts --> items.counts
items.listRows {tile:"inactive", view:"flat", limit:200, offset:0}
  -> { rows:[Tube Light 40W], total:1 }    the "Inactive 1" tile agrees
```

| #   | Tag  | Code                                                         | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ---- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ui/features/inventory/ItemsScreen/ItemsScreen.tsx:25`       | `chosenTile` (starts at "All active items") and `query` in state → `useItemRows({ tile, query })` and `useItemCounts()`                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2   | UI   | `ItemsScreen/components/ItemTiles/ItemTiles.tsx`             | Four tile buttons with their counts; the chosen one is `solid` and `aria-pressed="true"`; a count shows "–" until it loads                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 3   | UI   | `inventory/hooks/useItemRows/useItemRows.ts`                 | Effect on tile, query or `tick`: IPC `items.listRows {tile, view:"flat", query, limit:200, offset:0}`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | IPC  | `main/ipc/itemListHandlers.ts:11`                            | Zod `itemsListRowsInput` (tile and view from fixed lists, query ≤80, limit 1..500)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 5   | SVC  | `main/services/itemList/ItemListService.ts` `listRows`       | No query: repository `listItemRows`. With a query, `matchingIdsInTile`: `SearchService.searchVariants(query)` (the bill's index and ranking: names, item codes, search names, typos; one row per matching item, each ranked by its own sales, core `rankPreparedVariantMatches`) kept if in `listTileIds(tile)`, then `findIdsContaining(query, tile)`; the page of ids → `listItemRowsByIds`; `total` is the count of ids                                                                                                                                                          |
| 6   | REPO | `main/repositories/ItemListRepository/ItemListRepository.ts` | `listItemRows`: `WHERE` from `tileCondition` (research D10; merged-away items are in no tile), A to Z, `count(*)` for `total`. `findIdsContaining`: name, item code or a search name `LIKE %term%` with `%`/`_` escaped, `COLLATE NOCASE`, A to Z. `listItemRowsByIds`: one page's rows, in the order given                                                                                                                                                                                                                                                                         |
| 7   | REPO | same, `countTiles` (`:53`)                                   | `items.counts`: active, active below zero, families with two or more active items, inactive                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 8   | UI   | `ItemsScreen/listedItems/listedItems.ts`                     | Item rows → `Item`, the shape the row actions and dialogs take                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 9   | UI   | `ItemsScreen.tsx:31` `reload`                                | After any change on the screen (edit, adjust, deactivate, merge, import), the list **and** the counts reload (FR-003)                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 10  | UI   | `ItemsScreen.tsx:94`                                         | Table: name, unit, ₹ price, stock, "Negative stock: needs correction" / "Inactive" badges, and the row's actions (`ItemsScreen/components/ItemRowActions/ItemRowActions.tsx:27-56`): an **Adjust stock** button, and a **⋯** menu (Radix `DropdownMenu`, labelled "More actions for {item}") with Edit, Units (W32), Names and codes (W31), History (W41), Add variants (W27; only on a row that has a family, but its dialog can save only for a family with attributes), Merge (W33), then Deactivate or Reactivate. The menu's entries are built by `buildMenuEntries` (`:7-20`) |
| 11  | UI   | `ItemsScreen.tsx` empty text                                 | No rows: "No items match." with a search, else the tile's own sentence ("No item needs correction.")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Example: typing `nal` finds "Bib Tap Brass 15mm" by its search name; typing
`ITM-0009` finds that item; typing `putty` with "Needs correction" chosen
lists only the putty items below zero.

The Items search and the **bill** search (W28) use the same in-memory index,
so a word that finds an item on a bill finds it here. The Items list then
adds items whose name, code or search name merely contains the text ("mm"
finds "PVC Pipe 12mm"). They differ in what they show: the bill folds a
family into one row ranked by the family's sales, the Items list shows each
item ranked by its own (until spec 021 PR 3 adds family rows). Inactive
items are not in the index, so "Inactive" uses the contains step only.

The header also holds the 002 buttons (`ItemsScreen.tsx:45-55`): Import
(W38, W39), Labels (W40), Data issues (W42), Merge log (W34), New family
(W26), Add item (W4).

| Case                            | What happens                                                                                 | User sees                            |
| ------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------ |
| Typing fast                     | One request per keystroke; older answers ignored by the `live` flag                          | only the latest results              |
| No items at all                 | `items.length === 0`, no filter                                                              | "No items yet. Add your first item." |
| No match                        | same, with a query or filter                                                                 | "No items match."                    |
| More than 200 matches           | only the first 200 rows; `total` is the true count                                           | "350 items", 200 rows                |
| Typed `%` or `_`                | escaped, matched literally                                                                   | items containing `%`                 |
| A search matching 40,000 items  | ids only in memory; one page of rows read                                                    | "40,000 items", 200 rows             |
| Search with another tile chosen | the index's matches, kept only if in the tile                                                | "putty" + Needs correction: 1 row    |
| Request fails                   | `useItems` has `.finally` but no `.catch`: the rejection is unhandled and the old list stays | old list, no message (known gap)     |

---

## W4. Add an item

**Trigger:** Items → **Add item**, fill the form, **Save** (or Enter in any field).

Example: "Copper wire 1.5 sq mm", unit metre, ₹120.50, opening 100.

| #   | Tag  | Code                                                | What happens                                                                                                                                                                           |
| --- | ---- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ItemsScreen.tsx:53`                                | `setForm({})` → `<ItemForm item={undefined}>` opens                                                                                                                                    |
| 2   | UI   | `ItemForm/useItemFormFields/useItemFormFields.ts:7` | Field state. Choosing a unit resets the decimal choice (`:20`), so "Allow decimals" defaults from the unit: metre/kg/litre yes, pcs/box no (`core/quantity.ts` `defaultAllowsDecimal`) |
| 3   | UI   | `ItemForm.tsx:84` or `:26-31`                       | Save click, or Enter inside an `<input>` → `save()`                                                                                                                                    |
| 4   | UI   | `ItemForm/useItemFormSave/useItemFormSave.ts:43`    | `isSaveRunning` ref: a second Enter in the same moment is ignored                                                                                                                      |
| 5   | UI   | `useItemFormSave.ts:55` → `validateItemForm.ts:18`  | Checks in the page: name, unit, unit ≤20, price (`parseRupees`), opening (`parseQuantity`), whole number for non-decimal units                                                         |
| 6   | UI   | `useItemFormSave.ts:71`                             | Any error → show the list, stop                                                                                                                                                        |
| 7   | UI   | `useItemFormSave.ts:20` `sendItem`                  | No `item` → IPC `items.create {name, unit, allowsDecimal, pricePaise:12050, openingQtyMilli:100000}`                                                                                   |
| 8   | IPC  | `handlers.ts:113`                                   | Zod `itemsCreateInput` (trimmed name 1..120, unit 1..20, price ≥0, opening ≥0)                                                                                                         |
| 9   | SVC  | `InventoryService.ts:29` `createItem`               | `allowsDecimal` (given or default); `assertQuantity(opening, allowsDecimal)`                                                                                                           |
| 10  | SVC  | same, `db.transaction`                              | **BEGIN**                                                                                                                                                                              |
| 11  | REPO | `ItemRepository.ts:141` `findActiveByName`          | Active item with the same name, any case → `DUPLICATE_NAME` with the matches as `details`                                                                                              |
| 12  | REPO | `ItemRepository.ts:77` `create`                     | `INSERT item_family` (a family of one, no axes); `INSERT item_variant` with code from `nextItemCode` (`:63`, e.g. `ITM-0001`), stock 0                                                 |
| 13  | REPO | `StockRepository.ts:49` `append`                    | Opening ≠ 0: `INSERT stock_movement` (`opening`, qty 100000, `to` = Shop floor)                                                                                                        |
| 14  | REPO | `ItemRepository.ts:156` `addStockDelta`             | `UPDATE item_variant SET stock_milli = stock_milli + 100000`                                                                                                                           |
| 15  | SVC  | same                                                | **COMMIT**, return `{item}`                                                                                                                                                            |
| 16  | IPC  | `handlers.ts:114` `searchRefreshedAfter`            | After the commit, `SearchService.refreshVariant` re-reads the family, so the new item is in the bill search at once (W28)                                                              |
| 17  | UI   | `useItemFormSave.ts:75-76`                          | Toast "Copper wire 1.5 sq mm saved"; `onDone` → close dialog, `reload()` the list (W3)                                                                                                 |

| Case                                    | Where                                 | User sees                                                                                        |
| --------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Name empty                              | `validateItemForm.ts:20`              | "Name is required" (no call made)                                                                |
| Unit missing / custom unit too long     | `:21-23`                              | the unit message                                                                                 |
| Price "12.345" or "abc"                 | `:24-25`                              | price message                                                                                    |
| Opening "2.5" for pcs                   | `:27`                                 | "whole numbers only"                                                                             |
| Same name as an active item ("mcb 16a") | `findActiveByName` → `DUPLICATE_NAME` | "An item with this name already exists" + the list of existing items; save blocked until renamed |
| Same name as an **inactive** item       | allowed                               | saved                                                                                            |
| Opening 0 or blank                      | step 13 skipped                       | item with stock 0, no movement                                                                   |
| Double Enter                            | ref blocks the second                 | one item                                                                                         |
| Any SQL error                           | transaction rolls back                | the error text; no half item                                                                     |
| Cancel / Esc / click outside            | `onOpenChange(false)` → `onClose`     | dialog closes, nothing saved                                                                     |

---

## W5. Edit an item

**Trigger:** Items → **⋯** on a row → **Edit** → change → **Save**.

| #   | Tag  | Code                                     | What happens                                                                                  |
| --- | ---- | ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1   | UI   | `ItemsScreen.tsx:115`                    | `setForm({item})` → form filled from the item; opening field hidden                           |
| 2   | UI   | `useItemFormSave.ts:22-24`               | IPC `items.update {id, name, unit, pricePaise}` (no stock, no decimal flag)                   |
| 3   | IPC  | `handlers.ts:116`                        | Zod `itemsUpdateInput`                                                                        |
| 4   | SVC  | `InventoryService.ts:58` `updateItem`    | **BEGIN**; `items.get(id)` → `NOT_FOUND`                                                      |
| 5   | SVC  | same                                     | Will be active and name changed → duplicate check excluding itself → `DUPLICATE_NAME`         |
| 6   | SVC  | same                                     | Unit changed **and** current stock is whole → `allowsDecimal` reset to the new unit's default |
| 7   | REPO | `ItemRepository.ts:114` `update`         | `UPDATE item_variant` with only the given fields; renames the family too                      |
| 8   | SVC  |                                          | **COMMIT**                                                                                    |
| 9   | IPC  | `handlers.ts:117` `searchRefreshedAfter` | The bill search re-reads the family (new name, active or not)                                 |
| 10  | UI   |                                          | Toast, close, reload                                                                          |

This form edits a single item. A family's variants have more fields
(brand, category, axes, HSN); `families.update` and `variants.update` exist
for them in the contract, but **no screen calls them yet**.

| Case                                 | What happens                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| Rename "MCB 16A" → "MCB 16A Havells" | Item renamed. **Old bills keep "MCB 16A"**: bill lines store a name snapshot |
| Price ₹183.20 → ₹190.00              | Only new bills use it; saved bills keep their rate                           |
| Unit pcs → box with stock 7          | `allowsDecimal` reset to box default (no)                                    |
| Unit pcs → metre with stock 2.5      | stock not whole, so `allowsDecimal` is left as it was                        |
| Stock change wanted                  | Not here: the form says to use "Adjust stock" (W7)                           |
| Item deleted meanwhile               | `NOT_FOUND` "Item not found"                                                 |

---

## W6. Deactivate or reactivate an item

**Trigger:** Items → **⋯** on a row → **Deactivate** (or **Reactivate**).

| #   | Tag  | Code                                         | What happens                                                                                                          |
| --- | ---- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ItemsScreen.tsx:122` → `:31` `toggleActive` | IPC `items.update {id, active: !active}`                                                                              |
| 2   | SVC  | `InventoryService.ts:58`                     | Reactivating (`active:true`): a merged-away item → `MERGED`; then the duplicate-name check                            |
| 3   | REPO | `ItemRepository.ts:114`                      | `UPDATE item_variant SET is_active = 0/1`                                                                             |
| 4   | UI   | `ItemsScreen.tsx:34`                         | `reload()`; the row disappears unless "Show inactive" is ticked. The bill search drops or adds it (`handlers.ts:117`) |

| Case                                              | What happens                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deactivate                                        | Hidden from bill search (W8), stock and history kept. Never deleted                                                                                                                                                                                                                                                                                 |
| Reactivate an item that was merged away           | The row's **⋯** menu (with **Show inactive** ticked) still has **Reactivate**, but it is refused: error toast `MERGED` "This item was merged into another; reverse the merge instead", and nothing in the request is saved. `variants.setActive` refuses the same way (`FamilyService.ts:160`; both use `mergedItem/refuseMergedReactivation.ts:9`) |
| Reactivate while another active item has the name | `DUPLICATE_NAME` → error toast                                                                                                                                                                                                                                                                                                                      |
| A recovered draft still holds a now-inactive item | Save refuses with `ITEM_INACTIVE` (W12)                                                                                                                                                                                                                                                                                                             |
| Any failure                                       | `toast("error", message)` (`ItemsScreen.tsx:36`)                                                                                                                                                                                                                                                                                                    |

---

## W7. Adjust stock

**Trigger:** Items → **Adjust stock** → choose **Add/remove** or **Set to** →
quantity → note → **Save**.

Example: counted 95 m of wire, stock says 100 m: **Set to** 95, note
"Count 22 Nov".

| #   | Tag  | Code                                                             | What happens                                                                                                           |
| --- | ---- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ItemsScreen.tsx:116`                                            | `setAdjusting(item)` → `<AdjustStockDialog>`                                                                           |
| 2   | UI   | `AdjustStockDialog.tsx:25` `save` (button `:100` or Enter `:76`) | A leading `-` is allowed only in "add" mode (`:27`); `parseQuantity` (`core/quantity.ts`)                              |
| 3   | UI   | `:29-30`                                                         | Bad quantity → "Enter a quantity, for example 5 or 2.5"; empty note → "A note is required"                             |
| 4   | UI   | `:33`                                                            | IPC `stock.adjust {itemId, mode:"set", quantityMilli:95000, note}`                                                     |
| 5   | IPC  | `handlers.ts:119`                                                | Zod `stockAdjustInput` (note ≤200)                                                                                     |
| 6   | SVC  | `InventoryService.ts:90` `adjustStock`                           | Blank note → `NOTE_REQUIRED`. **BEGIN**                                                                                |
| 7   | SVC  | same                                                             | `items.get` → `NOT_FOUND`; `assertQuantity` → `INVALID_QUANTITY` for decimals on pcs; set below 0 → `INVALID_QUANTITY` |
| 8   | SVC  | same                                                             | `delta = add ? qty : qty - current` = 95000 - 100000 = **-5000**                                                       |
| 9   | SVC  | same                                                             | `delta === 0` → return `{movement:null}`, nothing written                                                              |
| 10  | REPO | `StockRepository.ts:49`                                          | `INSERT stock_movement` (`adjustment`, 5000, `from` Shop floor, note)                                                  |
| 11  | REPO | `ItemRepository.ts:156`                                          | `stock_milli + (-5000)`                                                                                                |
| 12  | SVC  |                                                                  | **COMMIT**                                                                                                             |
| 13  | UI   | `AdjustStockDialog.tsx:39-40`                                    | Toast "Copper wire 1.5 sq mm: stock updated", close, reload                                                            |

```
mode  typed   current   delta     movement written
add   "5"     100       +5000     adjustment, to Shop floor
add   "-5"    100       -5000     adjustment, from Shop floor
set   "95"    100       -5000     adjustment, from Shop floor
set   "100"   100       0         none (still "stock updated")
set   "-5"    -         -         UI: "Enter a quantity..."
```

| Case                                     | User sees                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| "2.5" on a pcs item                      | "this unit accepts whole numbers only" (from main, shown in the dialog) |
| Fixing negative stock after a sale (W12) | Set to the counted amount; the badge clears on the next screen switch   |
| Error                                    | Shown inside the dialog (`:42`), dialog stays open                      |

---

## W8. Find an item and add it to the bill

**Trigger:** New bill → type in the search box → arrow keys → Enter (or click).

The search goes to the in-memory index (W28), not to SQL. A family with
several variants comes back as **one row**; choosing it opens the variant
grid (W29) or, for a base paint, the tinting desk (W35).

| #   | Tag | Code                                                                  | What happens                                                                                                                                                                                                             |
| --- | --- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | UI  | `billing/NewBillScreen/components/BillSearchBox/BillSearchBox.tsx:43` | `onQueryChange` → `useItemSearch` `setQuery`                                                                                                                                                                             |
| 2   | UI  | `NewBillScreen/hooks/useItemSearch/useItemSearch.ts:14`               | Fewer than 2 characters (`MIN_QUERY_LENGTH`) → no call, no list                                                                                                                                                          |
| 3   | UI  | `useItemSearch.ts:20`                                                 | IPC `items.search {query, limit:8}` (`MAX_MATCHES`) → W28                                                                                                                                                                |
| 4   | UI  | `useItemSearch.ts:22`                                                 | Latest answer only; highlight reset to the first row                                                                                                                                                                     |
| 5   | UI  | `BillSearchBox.tsx:57-83`                                             | Each row: name, then "(metre)" for a variant or "(Family: choose a variant)" for a family; "₹183.20 · stock 10", and "(negative)" below zero. A family row shows its lowest price and the stock of all its live variants |
| 6   | UI  | `BillSearchBox.tsx:16-32`                                             | ↓/↑ move the highlight; **Enter** chooses it; **Esc** clears. Enter on text that looks like a scanned code (`scannedCode.ts:4`: a valid barcode with a digit) goes to W30 instead                                        |
| 7   | UI  | `:62`                                                                 | Mouse: `onMouseDown` + `preventDefault` (focus stays in the search box)                                                                                                                                                  |
| 8   | UI  | `NewBillScreen.tsx:69` `chooseRow`                                    | Variant row → `addItemAndClearSearch` (`:61`). Family row → `setGridFamily` → `FamilyPicker` (`components/FamilyPicker/FamilyPicker.tsx:13`): base paint → `TintPicker` (W35), others → `VariantGrid` (W29)              |
| 9   | UI  | `useBillForm/useBillForm.ts:43` `addItemToForm`                       | Item already on the bill → its quantity +1 (`"2"` → `"3"`). New → `buildLine` (`:11`): qty "1", rate from the item price, no discount                                                                                    |
| 10  | UI  | `useQuantityFocus.ts:12,25`                                           | Remembers the line; after render focuses and selects its quantity, so typing "3" replaces "1"                                                                                                                            |
| 11  | UI  | `BillLineRow.tsx:43`                                                  | Enter in quantity → focus back to search for the next item                                                                                                                                                               |
| 12  | UI  | `useBillForm.ts:71`                                                   | `evaluateDraft` re-runs (W9); autosave starts (W10)                                                                                                                                                                      |

```
"mcb" --items.search--> [ MCB 16A          (pcs)    variant ]--add line
                        [ Havells MCB      (Family) family  ]--grid W29
"apex ultima"---------> [ Apex Ultima      (Family) base_paint]--tint W35
"8901234567890" + Enter -> items.lookupBarcode (W30)
```

| Case                         | What happens                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------- |
| "m" (1 character)            | nothing                                                                             |
| "zz" no match                | "No matching items"                                                                 |
| "cooper" (typo)              | still finds "Copper wire 1.5 sq mm": a word of 4 to 7 letters may have 1 typo (W28) |
| Item inactive or merged away | not in results                                                                      |
| Same MCB added twice         | one line, qty 2                                                                     |
| Same tinted can twice        | two lines: a tinted can is always its own line (`useBillForm.ts:108`)               |
| Enter with no match          | ignored                                                                             |
| Search call fails            | `.catch(() => {})`: list stays as it was                                            |

---

## W9. Change lines, discounts, customer, payment; clear

**Trigger:** type in a line's Qty / Rate / Discount, toggle ₹/%, Remove; type
bill discount, customer name, choose payment; **Clear**.

Every change follows the same path:

```
field onChange
  -> useBillForm patchLine / updateDraft / updateForm / removeLine
     (useBillForm.ts:73-104, immutable copy of the form)
  -> evaluation = useMemo(evaluateDraft(form.draft))   useBillForm.ts:71
       core/draftBill.ts  evaluateDraft: never throws
  -> BillLineRow: amount or "–" + error text   BillLineRow.tsx:82,97
  -> BillSummaryPanel: totals, errors, Save    BillSummaryPanel.tsx
  -> useRoundedTotal: round off for display    useRoundedTotal.ts:24
  -> useDraftAutosave (W10)
```

How `evaluateDraft` reads each line (`core/draftBill.ts`):

| Typed                        | Result                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------ |
| qty "2.5", unit metre        | 2500 milli                                                                     |
| qty "2.5", unit pcs          | "This unit accepts whole numbers only"                                         |
| qty "0" or ""                | "Quantity must be more than 0"                                                 |
| rate "120.50"                | 12050 paise; "abc" → "Enter the rate in rupees"                                |
| disc "1.25" ₹                | 125 paise; more than the line → "Discount cannot be more than the line amount" |
| disc "10" %                  | 10% of the line, half up (`percentOfPaise`)                                    |
| disc "150" %                 | "Discount % must be 0 to 100"                                                  |
| bill disc "900" ₹ on ₹849.60 | "Bill discount cannot be more than the total"                                  |
| no lines                     | "Add at least one item"                                                        |

| Control             | Code                                                            | Effect                                                                    |
| ------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Customer name       | `BillSummaryPanel.tsx:28`                                       | `updateForm({customerName})`, max 80                                      |
| Payment             | `:39`                                                           | `cash / upi / card / unpaid` label only                                   |
| Bill discount + ₹/% | `:65-83`                                                        | `updateDraft`                                                             |
| Remove              | `BillLineRow.tsx:86` → `removeLine`                             | line gone                                                                 |
| **Clear**           | `BillSummaryPanel.tsx:102` → `resetForm` (`useBillForm.ts:116`) | new empty form **with a new `clientBillId`**; disabled when already empty |
| Save button         | `BillSummaryPanel.tsx:111`                                      | `disabled` while `evaluation.valid` is false                              |

Display rounding: `useRoundedTotal` reads `settings.get` **once when the screen
mounts**. If rounding is on, ₹849.60 shows "Round off +₹0.40, Grand total
₹850.00". A negative unfinished total is not rounded. If settings change, the
display updates the next time the New bill screen mounts. Main recomputes
the rounding on save anyway (W12).

Summary errors drop the two generic messages starting "Fix" and "Add", since
each line shows its own error.

---

## W10. Draft autosave

**Trigger:** any change to the bill form.

| #   | Tag  | Code                                                    | What happens                                                                            |
| --- | ---- | ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | UI   | `NewBillScreen.tsx:55`                                  | Enabled only when `ready && !saved && !recover`                                         |
| 2   | UI   | `billing/hooks/useDraftAutosave/useDraftAutosave.ts:10` | The first run after mounting is skipped (an empty form must not wipe a saved draft)     |
| 3   | UI   | `:14-17`                                                | Debounce 300 ms: every change restarts the timer                                        |
| 4   | UI   | `:15`                                                   | IPC `bills.draft.save {payload: form}`; empty form (`billForm.ts:11`) → `payload: null` |
| 5   | IPC  | `handlers.ts:127`                                       | Zod `draftSaveInput` (any JSON)                                                         |
| 6   | REPO | `BillRepository.ts:197` `saveDraft`                     | `DELETE draft_bill`; `INSERT` the JSON (one row at most)                                |

| Case                                   | What happens                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| Typing "183.20" quickly                | one save, 300 ms after the last key                                          |
| Recovery dialog open                   | autosave off, so the old draft is not overwritten before the cashier chooses |
| After save                             | off (saved view); main already cleared the draft in the save transaction     |
| Save fails                             | `.catch(() => {})` silently; next change tries again                         |
| `draft_bill` is not a financial record | it may be deleted and replaced, unlike bills                                 |

---

## W11. Recover a bill after a crash

**Trigger:** the power went off with 2 lines typed; the app starts again.

| #   | Tag | Code                                                      | What happens                                                                                                        |
| --- | --- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `NewBillScreen.tsx:49` → `billForm.ts:14` `loadDraftForm` | IPC `bills.draft.load` → `BillRepository.ts:205` reads the JSON                                                     |
| 2   | UI  | `billForm.ts:17-23`                                       | No payload, no `draft`, `lines` not an array or empty → `null` (no dialog)                                          |
| 3   | UI  | `billForm.ts:24`                                          | Merge onto `emptyForm()` so missing fields get defaults                                                             |
| 4   | UI  | `NewBillScreen.tsx:151` → `RecoverDraftDialog.tsx`        | "The app closed before the last bill was saved. Continue that bill?" with "2 lines: Copper wire 1.5 sq mm, MCB 16A" |
| 5a  | UI  | **Continue** → `NewBillScreen.tsx:158`                    | `replaceForm` with the draft, **keeping its `clientBillId`**                                                        |
| 5b  | UI  | **Discard** → `:154`                                      | IPC `bills.draft.save {payload:null}`; empty form                                                                   |

| Case                                        | What happens                                            |
| ------------------------------------------- | ------------------------------------------------------- |
| Draft from an older version, odd shape      | step 2/3 guards; worst case no dialog                   |
| `bills.draft.load` fails                    | `.catch`, screen still becomes ready                    |
| Continue, but an item was deactivated since | Save → `ITEM_INACTIVE` "MCB 16A is inactive" (W12)      |
| Continue, but prices changed                | the draft keeps the typed rate; the cashier may edit it |

---

## W12. Save the bill

**Trigger:** **Save bill (Ctrl+S)** button, or Ctrl/Cmd+S anywhere on the New
bill screen.

### Renderer

| #   | Tag | Code                                                             | What happens                                                                                                                                                                                                                                                       |
| --- | --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | UI  | `BillSummaryPanel.tsx:111` or `useBillSave/useBillSave.ts:38-50` | Click, or `keydown` Ctrl/Cmd+S (`preventDefault` stops the browser's "save page")                                                                                                                                                                                  |
| 2   | UI  | `useBillSave.ts:67`                                              | `evaluation.valid === false` → toast first error ("Fix the highlighted lines") and stop                                                                                                                                                                            |
| 3   | UI  | `:72`                                                            | `input === null` or `isSaveRunning` (ref, set at once) → return silently                                                                                                                                                                                           |
| 4   | UI  | `:76-77`                                                         | Lock, `isSaving` → button spinner                                                                                                                                                                                                                                  |
| 5   | UI  | `:10` `buildSaveInput`                                           | `{clientBillId, customerName?, paymentMode, billDiscountPaise, lines:[{itemId, quantityMilli, ratePaise, lineDiscountPaise, enteredUom?, tint?}]}`. A line in another unit is sent **as typed** (2 roll), and main converts it. The page's totals are **not** sent |
| 6   | IPC | `:79` → W0 → `handlers.ts:137`                                   | Zod `billsSaveInput` (`clientBillId` must be a UUID)                                                                                                                                                                                                               |

### Main process

| #   | Tag  | Code                                                           | What happens                                                                                                                                                                                                               |
| --- | ---- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7   | SVC  | `main/services/BillingService/BillingService.ts:45` `saveBill` | Parse again (`:49`); no lines → `EMPTY_BILL` (`:51`)                                                                                                                                                                       |
| 8   | SVC  | `:52`                                                          | **BEGIN** (every repository built on `tx`)                                                                                                                                                                                 |
| 9   | REPO | `:60` → `BillRepository.ts:158` `findByClientBillId`           | Already saved with this id → return **that** bill (no new number, no stock change)                                                                                                                                         |
| 10  | SVC  | `:72` → `enteredUnits.ts:19` `toBaseLines`                     | A line typed in another unit ("2 roll") is turned into the base unit with the item's conversion (2 roll × 90 m = 180 m); the typed unit and quantity are kept for the bill line. No such conversion → `UNKNOWN_UNIT` (W32) |
| 11  | REPO | `:73-80`                                                       | For each line: `items.get` → `NOT_FOUND`; inactive → `ITEM_INACTIVE`; `assertQuantity` → `INVALID_QUANTITY`                                                                                                                |
| 12  | SVC  | `:82` → `tintedLines.ts:73` `prepareTintedLine`                | A tinted can (line with `tint`) is checked and priced **before anything is written**: its formula, the colorant ml, the price (shade price, or base price + tint charge) and the cost (W35)                                |
| 13  | CORE | `:83-90` → `core/billing.ts` `computeBill`                     | A tinted line's rate is replaced by the price from step 12. Line amounts [30000, 54960], total 84960; bad discount → `INVALID_DISCOUNT`                                                                                    |
| 14  | CORE | `:93-95`                                                       | `billedAt = now`; `businessDateOf(billedAt, shop zone)` = "2026-11-22"; FY "26-27"                                                                                                                                         |
| 15  | REPO | `:96` → `BillRepository.ts:68` `nextSeq`                       | `INSERT … ON CONFLICT DO UPDATE last_seq = last_seq + 1 RETURNING` → 123                                                                                                                                                   |
| 16  | CORE | `:101` `formatBillNumber`                                      | "C1/26-27/000123"; seq above 999999 → `INVALID_FIELD`                                                                                                                                                                      |
| 17  | CORE | `:109` `roundBillTotal`                                        | +40 → 85000 (0 when the setting is off)                                                                                                                                                                                    |
| 18  | REPO | `:111` → `BillRepository.ts:90` `insertBill`                   | `INSERT bill` (status posted, doc title, **time zone**) + `INSERT bill_tender` (cash, 85000, label). CHECK `total = subtotal - discount + round_off`                                                                       |
| 19  | REPO | `:129` → `BillRepository.ts:128` `insertLines`                 | 2 × `INSERT bill_line` with name/unit snapshots, the typed unit and quantity, and a tinted line's formula, charge and cost (`tintColumns`)                                                                                 |
| 20  | REPO | `:145-153`                                                     | Per line: `StockRepository.append` (`sale`, `from` Shop floor, `doc_id` = bill) + `ItemRepository.addStockDelta(-qty)`                                                                                                     |
| 21  | REPO | `:154` → `tintedMovements.ts:16` `writeTintedLine`             | Tinted line only: `INSERT bill_line_tint` per colorant, and a `sale` movement per colorant (ml × cans), posted to the colorant's survivor if it was merged                                                                 |
| 22  | REPO | `:165` `SalesStatRepository.recordSale`                        | Counts the sale for the 90-day search ranking (W28)                                                                                                                                                                        |
| 23  | REPO | `:166` → `BillRepository.ts:210`                               | `DELETE draft_bill`                                                                                                                                                                                                        |
| 24  | SVC  | `:168`                                                         | Items on this bill now below zero, colorants included                                                                                                                                                                      |
| 25  | SVC  | `:173`                                                         | **COMMIT**; read back so tinted lines come with their colorants; return `{bill, lines, negativeStockItems}`                                                                                                                |
| 26  | IPC  | `handlers.ts:138` `salesCountsRefreshedAfter`                  | After the commit, the search index takes the new 90-day counts; if that fails it is marked for a rebuild, and the save still succeeds                                                                                      |

### Back in the renderer

| #   | Tag | Code                   | What happens                                                     |
| --- | --- | ---------------------- | ---------------------------------------------------------------- |
| 27  | UI  | `useBillSave.ts:79-80` | `setSaved(result)`; `onSaved` = `resetForm` (new `clientBillId`) |
| 28  | UI  | `NewBillScreen.tsx:74` | `saved` → render `<BillView>` (W13-W15); autosave off            |

```
UI evaluate --valid--> call bills.save --> Zod --> computeBill
   BEGIN
     same clientBillId? --yes--> return first bill ------------+
     units -> base; items ok? tinted lines priced?             |
       --no--> throw --> ROLLBACK --> toast                    |
     date, FY --> nextSeq 123 --> number --> round off         |
     bill + tender --> lines --> sale movements + stock        |
     colorants + their movements --> 90-day sales count        |
     clear draft --> negatives                                 |
   COMMIT                                                      |
UI <------------------- {bill, lines, negativeStockItems} <----+
   BillView (print allowed only now)
```

### All cases

| Case                                            | Where                                | User sees                                                                                                                         |
| ----------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| A line has an error, Ctrl+S                     | `useBillSave.ts:67`                  | toast "Error: Fix the highlighted lines"                                                                                          |
| Button while invalid                            | disabled                             | nothing                                                                                                                           |
| Ctrl+S twice quickly                            | ref lock (step 3)                    | one save                                                                                                                          |
| Same request reaches main twice (retry)         | step 9                               | the same bill 000123, stock taken once                                                                                            |
| Item deactivated since it was added             | step 11                              | toast "MCB 16A is inactive"; nothing saved, number not used                                                                       |
| Item unit changed to pcs, line qty 2.5          | step 11                              | "this unit accepts whole numbers only"                                                                                            |
| Discount larger than line (changed meanwhile)   | step 13                              | `INVALID_DISCOUNT` message                                                                                                        |
| Sale takes stock below zero                     | step 24                              | **saved**; BillView warns "Stock is now below zero for: MCB 16A (-1 pcs). Correct stock from the Items screen."; Items badge (W2) |
| 1 April 00:30 IST                               | step 14                              | first bill of "27-28": `C1/27-28/000001`                                                                                          |
| PC set to London time                           | step 14                              | date and FY still from the shop's zone (W22 warns)                                                                                |
| Rounding off in Settings                        | step 17                              | round off 0, total ₹849.60                                                                                                        |
| Line in rolls, conversion removed meanwhile     | step 10                              | `UNKNOWN_UNIT` "This item is not sold in roll"                                                                                    |
| Tinted can whose formula no longer fits the can | step 12                              | `FORMULA_BASE_MISMATCH` "This formula is for a different base can"                                                                |
| Colorant stocked in pcs, not ml                 | step 12                              | refused (`tintChecks.ts:32` `requireMillilitres`)                                                                                 |
| Colorant has no purchase price                  | step 12                              | saved; the line's cost is unknown (`null`), never guessed                                                                         |
| Any DB error (CHECK, disk)                      | ROLLBACK                             | `INTERNAL` toast; no bill, no number used, stock unchanged                                                                        |
| Process killed after COMMIT, before the reply   | draft was cleared in the transaction | next start: no recovery dialog; the bill is in the DB                                                                             |

---

## W13. Print the bill

**Trigger:** after saving, on the saved-bill view (or a bill opened from the
Bills screen, W24): pick **Print to:** Receipt / A5 / A4, press **Print** (it
has focus, so Enter works too).

### Renderer

| #   | Tag | Code                                                             | What happens                                                                      |
| --- | --- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1   | UI  | `billing/BillView/BillView.tsx:26`                               | `target` state, default `"receipt"`                                               |
| 2   | UI  | `BillView/components/PrintTargetSelect/PrintTargetSelect.tsx:13` | Radix `Select` → `setTarget("a4")` etc.                                           |
| 3   | UI  | `BillView/components/BillActions/BillActions.tsx:20`             | Print button (`autoFocus`, spinner while `busy === "print"`) → `print()`          |
| 4   | UI  | `BillView/useBillActions/useBillActions.ts:20-24`                | `setBusy("print")`, clear the last error; IPC `bills.print {id: bill.id, target}` |

### Main process

| #   | Tag  | Code                                                                                   | What happens                                                                                                |
| --- | ---- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 5   | IPC  | W0 → `handlers.ts:150`                                                                 | Zod `billsPrintInput`: `id` non-empty, `target` ∈ receipt/a4/a5                                             |
| 6   | SVC  | `main/services/PrintService/PrintService.ts:34` `print`                                | Calls `this.html(id, target)`                                                                               |
| 7   | REPO | `PrintService.ts:24` → `BillRepository.ts:177` `get`                                   | Bill + lines + tender mode; missing → `NOT_FOUND` "Bill not found"                                          |
| 8   | REPO | → `BillRepository.ts:15` `toBill`                                                      | `billDate = localIsoOf(billed_at, bill.time_zone)`: shown in the zone **the bill was saved in**             |
| 9   | REPO | → `SettingsRepository.ts:14`                                                           | Shop name, address, phone, footer, receipt width (current values)                                           |
| 10  | SVC  | → `main/services/billHtml/billHtml.ts:64` `renderBillHtml`                             | Full HTML page; every text value through `esc()`; no tax words                                              |
| 11  | SVC  | → `billHtml.ts:36` `pageSpec`                                                          | receipt: `@page {size: 80mm auto}` (58 mm when the shop's paper is 58 mm, otherwise 80); a4/a5: sheet size  |
| 12  | OS   | `PrintService.ts:37` → `main/services/electronRenderer/electronRenderer.ts:42` `print` |                                                                                                             |
| 13  | OS   | `electronRenderer.ts:25` `withWindow`                                                  | New hidden `BrowserWindow` (`:9`: `show:false`, sandbox, isolation, no Node, **`javascript:false`**)        |
| 14  | OS   | same                                                                                   | `loadURL("data:text/html;charset=utf-8," + encoded HTML)`                                                   |
| 15  | OS   | `:42-52`                                                                               | `webContents.print({silent:false, printBackground:true}, callback)` → the **operating system print dialog** |
| 16  | OS   | callback                                                                               | `(success, reason)`                                                                                         |
| 17  | OS   | `withWindow` `finally`                                                                 | `destroy()` the hidden window, **always**                                                                   |
| 18  | SVC  | `PrintService.ts:38-40`                                                                | Interpret the result (table below)                                                                          |

### Back in the renderer

| #   | Tag | Code                                                | What happens                                                                                                                                                                                                    |
| --- | --- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19  | UI  | `useBillActions.ts:25-26` → `:9` `printFailureText` | On error: the message is shown **beside the buttons** (`BillView.tsx:49`, a `StatusMessage`, not a toast), plus "The bill is saved. You can try again or save a PDF." unless the code is already `PRINT_FAILED` |
| 20  | UI  | `useBillActions.ts:27-28`                           | `finally` → `busy = null`                                                                                                                                                                                       |

```
BillView  Print
  |  call bills.print {id, target}
  v
handler -> Zod -> PrintService.print
                    html(): BillRepository.get  (NOT_FOUND?)
                            SettingsRepository.get
                            renderBillHtml + pageSpec
                    electronRenderer.print(html)
                      hidden window (no JS) <- data: URL
                      webContents.print -> OS dialog
                         printed  -> {printed:true}
                         cancel   -> {printed:false}
                         failed   -> PRINT_FAILED
                      finally destroy window
  <- Result
BillView: error? message : nothing      busy off
```

What the receipt says (from `renderBillHtml`, 80 mm):

```
                Estimate
                My Shop
         12 MG Road, Jaipur
             98290 00000
Bill No: C1/26-27/000123
Date: 22/11/2026 14:30
Payment: Cash
# Item                    Qty     Rate          Amount
1 Copper wire 1.5 sq mm   2.5 metre ₹120.50 -₹1.25 ₹300.00
2 MCB 16A                 3 pcs   ₹183.20       ₹549.60
Total                                          ₹849.60
Round off                                       +₹0.40
Grand Total                                    ₹850.00
               Thank you
```

### All cases

| Case                           | `print` callback           | Service result                                                                               | User sees                                                            |
| ------------------------------ | -------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Printed                        | `success: true`            | `{printed:true}`                                                                             | the paper; no toast                                                  |
| Cancelled in the OS dialog     | `false`, `"cancelled"`     | `{printed:false}`                                                                            | nothing (cancelling is not an error)                                 |
| Printer offline / job failed   | `false`, `"failed"`        | throws `PRINT_FAILED` "Printing failed: failed. The bill is saved; try again or save a PDF." | that message beside the buttons                                      |
| Hidden window fails to load    | throws                     | `PRINT_FAILED`                                                                               | same message                                                         |
| Bill id unknown                | before printing            | `NOT_FOUND`                                                                                  | "Bill not found The bill is saved. You can try again or save a PDF." |
| Cancelled bill reprinted       |                            | prints with a boxed **CANCELLED** and the reason                                             |                                                                      |
| Item renamed since             |                            | the line prints the **snapshot** name                                                        | identical reprint                                                    |
| Shop renamed since             |                            | header uses the **current** shop name                                                        |                                                                      |
| Shop's time zone changed since |                            | date shown in the bill's **stored** zone                                                     | same date as the first print                                         |
| Item name contains `<b>`       | `esc()`                    | printed as text, not HTML                                                                    |                                                                      |
| Tinted can on the bill         | `billHtml.ts:57` `tintRow` | a row under it: "Blue 4 ml, Black 1.5 ml per can. Non-returnable (tinted)"                   | same note on screen (`TintedNote.tsx:8`)                             |
| Print twice                    |                            | two print jobs; the database is never touched                                                |                                                                      |

**Why a print failure can never damage the bill:** the bill was committed in
W12 before this screen existed, and `PrintService` has no write methods.

---

## W14. Save the bill as a PDF

**Trigger:** saved-bill view → choose paper → **Save PDF**.

| #   | Tag | Code                                                  | What happens                                                                                     |
| --- | --- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | UI  | `BillActions.tsx:23` → `useBillActions.ts:32` `pdf()` | `setBusy("pdf")`                                                                                 |
| 2   | UI  | `useBillActions.ts:36-38`                             | IPC `system.pickPdfPath {defaultName:"C1-26-27-000123.pdf"}` (`/` and `\` become `-`)            |
| 3   | IPC | `systemHandlers.ts:69`                                | Pass-through schema (no Zod); `shell.pickPdfPath`                                                |
| 4   | OS  | `main/app/shell.ts:75`                                | `dialog.showSaveDialog(focused window, {defaultPath, filters: PDF})`                             |
| 5   | UI  | `useBillActions.ts:39`                                | `path === null` (cancelled) → `return` (the `finally` still clears busy)                         |
| 6   | UI  | `:40`                                                 | IPC `bills.exportPdf {id, target, filePath}`                                                     |
| 7   | IPC | `handlers.ts:155`                                     | Zod `billsExportPdfInput`                                                                        |
| 8   | SVC | `PrintService.ts:49` `exportPdf`                      | `html(id, target)` (W13 steps 7-11)                                                              |
| 9   | OS  | `electronRenderer.ts:54` `toPdf`                      | Hidden window; `printToPDF`: receipt page width = 80 mm ÷ 25.4 in, height 11.7 in; A4/A5 by name |
| 10  | OS  | `PrintService.ts`                                     | `fs.writeFile(filePath, pdf)`                                                                    |
| 11  | UI  | `useBillActions.ts:41`                                | Toast "PDF saved: /Users/…/C1-26-27-000123.pdf"; a failure is shown beside the buttons (`:43`)   |

| Case                                                       | User sees                                          |
| ---------------------------------------------------------- | -------------------------------------------------- |
| Cancel the save dialog                                     | nothing                                            |
| Folder not writable / disk full / file open in another app | `WRITE_FAILED` "Could not create the PDF: EACCES…" |
| Bill not found                                             | `NOT_FOUND` "Bill not found"                       |
| Existing file chosen                                       | the OS dialog asks to replace it; then overwritten |

---

## W15. Start the next bill

**Trigger:** saved-bill view → **New bill**.

| #   | Code                                                                            | What happens                                                                    |
| --- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | `BillActions.tsx:26` → `onLeave` = `onNew` = `useBillSave.ts:91` `startNewBill` | `setSaved(null)`                                                                |
| 2   | `NewBillScreen.tsx:74`                                                          | Renders the empty form (already reset with a new `clientBillId` in W12 step 27) |
| 3   | `NewBillScreen.tsx:57-59`                                                       | Focus back to the search box; autosave enabled again                            |

To see the bill again later, open it from the Bills screen (W24). There the
same button reads **Back to bills** (`BillView.tsx:45`).

---

## W16. Load and save settings

**Trigger:** open Settings; edit; **Save settings**.

| #   | Tag  | Code                                                                          | What happens                                                                                             |
| --- | ---- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `features/settings/SettingsScreen/useSettingsScreen.ts:14-20`                 | `refresh`: IPC `settings.get` then `backup.status`; a failure → error toast                              |
| 2   | REPO | `SettingsService.ts:26` → `SettingsRepository.ts:14`                          | The one `shop_profile` row → `IShopProfile`                                                              |
| 3   | UI   | `SettingsScreen.tsx:20`                                                       | Until loaded: "Loading…"                                                                                 |
| 4   | UI   | `useSettingsScreen.ts:22` `change(patch)`                                     | Every edit changes local state only                                                                      |
| 5   | CORE | `SettingsScreen.tsx:22` → `numberTemplateCheck.ts` → `validateNumberTemplate` | Live preview on every render (`ShopProfileFields`): "Preview: **C1/26-27/000001**" or the reason         |
| 6   | UI   | `components/BillSettingsFields/BillSettingsFields.tsx`                        | Document title (1..30), round total switch, time zone (live "unknown zone" error), paper 58mm/80mm/A4/A5 |
| 7   | UI   | `SettingsScreen.tsx:23,36`                                                    | Save disabled unless template ok, name not blank, `isBillSettingsValid` (title + zone)                   |
| 8   | UI   | `useSettingsScreen.ts:25` `save`                                              | IPC `settings.update` (whole profile)                                                                    |
| 9   | IPC  | `systemHandlers.ts:54`                                                        | Zod `settingsUpdateInput` (lengths, paper enum, `isValidTimeZone`)                                       |
| 10  | SVC  | `SettingsService.ts:30` `update`                                              | `validateNumberTemplate` again → `INVALID_FIELD` with the reason                                         |
| 11  | REPO | `SettingsRepository.ts:55`                                                    | `UPDATE shop_profile`                                                                                    |
| 12  | UI   | `useSettingsScreen.ts:27-29`                                                  | Show saved values; toast "Settings saved"; refresh backup status                                         |

| Series     | Template              | Worst case                   | Result                                           |
| ---------- | --------------------- | ---------------------------- | ------------------------------------------------ |
| `C1`       | `{series}/{fy}/{seq}` | `C1/99-00/999999` (15)       | ok                                               |
| `COUNTER1` | `{series}-{fy}-{seq}` | `COUNTER1-99-00-999999` (21) | "Number could be 21 characters; the limit is 16" |
| `C1`       | `{series}/{fy}`       | no `{seq}`                   | "Template must contain {seq}"                    |
| `C 1`      | `{series}/{fy}/{seq}` | has a space                  | "Series may use letters, digits, - and / only"   |

| Case                           | User sees                                                                  |
| ------------------------------ | -------------------------------------------------------------------------- |
| Load fails                     | error toast; stays on "Loading…"                                           |
| Zone "Asia/Kolkatta" (typo)    | field error; Save disabled                                                 |
| Saved: rounding switched off   | **future** bills only; the New bill display follows on its next mount (W9) |
| Saved: doc title "Tax Invoice" | future bills print it; old bills keep "Estimate" (stored per bill)         |
| Saved: series C2               | next bill starts the `C2` series at 000001                                 |
| Server rejects                 | error toast; screen keeps the typed values                                 |

---

## W17. Choose the backup folder

**Trigger:** Settings → **Choose** next to Backup folder.

| #   | Code                                                                                       | What happens                                                                        |
| --- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 1   | `components/BackupSection/BackupSection.tsx:29` → `useSettingsScreen.ts:35` `chooseFolder` | IPC `system.pickFolder` (`systemHandlers.ts:63`)                                    |
| 2   | `main/app/shell.ts:55`                                                                     | `dialog.showOpenDialog({openDirectory, createDirectory})`                           |
| 3   | `useSettingsScreen.ts:37`                                                                  | Cancelled → `null` → nothing                                                        |
| 4   | `:38-40`                                                                                   | Folder chosen → `save({...profile, backupFolder})` → W16 steps 8-12 **immediately** |

Note: step 4 saves the **whole** profile, so any other unsaved edits on the
screen are saved at the same time. If one of them is invalid, the folder is
not saved either and an error toast explains why.

---

## W18. Back up now

**Trigger:** Settings → **Back up now** (disabled until a folder is chosen).

| #   | Tag  | Code                                                           | What happens                                                                          |
| --- | ---- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | UI   | `BackupSection.tsx:44` → `useSettingsScreen.ts:43` `backUpNow` | busy; IPC `backup.run` (`systemHandlers.ts:28`)                                       |
| 2   | SVC  | `main/services/BackupService/BackupService.ts:85` `run`        | Folder blank → error "No backup folder is set"                                        |
| 3   | OS   | same                                                           | `target = <folder>/shopos-20261122-143000.sqlite`; `mkdir`                            |
| 4   | OS   | same                                                           | `sqlite.backup(target)`: SQLite **online backup API**; billing can carry on           |
| 5   | SVC  | `BackupService.ts:17` `validateBackupFile`                     | Opens the copy read-only: `integrity_check`, required tables                          |
| 6   | REPO | `BackupLogRepository.ts:24`                                    | `INSERT backup_log` status ok                                                         |
| 7   | OS   | `BackupService.ts:118` `prune`                                 | Keep the newest file of each of the last 30 days + newest 4 of today; delete the rest |
| 8   | UI   | `useSettingsScreen.ts:47`                                      | Toast "Backup complete"                                                               |
| 9   | UI   | `:50-52` `finally`                                             | Refresh status: "Last backup: 22/11/2026, 14:30:00"                                   |

| Case                                            | What happens            | User sees                                                                                                  |
| ----------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| Folder on a removed USB drive                   | `mkdir`/`backup` throws | partial file deleted; log row "failed"; `BACKUP_FAILED` toast; red "Backup failed" message with the reason |
| Copy fails the check                            | step 5 throws           | same as above                                                                                              |
| Logging the failure fails too                   | swallowed               | the **original** error is still reported                                                                   |
| 40 old backups in the folder                    | step 7                  | 30 days + 4 of today remain                                                                                |
| Files not named `shopos-YYYYMMDD-HHMMSS.sqlite` | ignored by prune        | never deleted                                                                                              |

---

## W19. Automatic backup, and backup on quit

**Trigger:** every 15 minutes; and when the shopkeeper closes the app.

```
startBackupTimer (backupLifecycle.ts:23)      every 15 min
        |
        v
runBackupQuietly (backupLifecycle.ts:6)
  folder set?  no  -> skip
               yes -> BackupService.run  (W18 steps 2-7)
  error -> console.error "Backup failed (shown in Settings)"
           (never thrown; Settings shows lastError)

close window -> window-all-closed -> app.quit()
             -> before-quit (backupLifecycle.ts:32)
                  isQuitting or no BackupService? -> let it quit
                  else: isQuitting = true; preventDefault;
                        stop timer; runBackupQuietly
                        finally: close SQLite; app.quit()
                  (second before-quit sees isQuitting -> quits)
```

| Case                  | What happens                                     |
| --------------------- | ------------------------------------------------ |
| No folder chosen      | no backup; nothing logged                        |
| Backup fails at quit  | logged; the app still closes                     |
| Quit during a restore | `isQuitting` already true (W20); no backup taken |

---

## W20. Restore a backup

**Trigger:** Settings → **Restore from backup** → choose file → type the last
bill number you printed → **Check** → read the plan → **Restore**.

Example: the backup ends at bill 120; bills up to `C1/26-27/000126` were
printed today.

### Part A: open the dialog

| #   | Tag | Code                                                                                                                              | What happens                                                                                                                      |
| --- | --- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `BackupSection.tsx:47` → `SettingsScreen.tsx:49` → `SettingsScreen/components/RestoreBackupDialog/useRestoreBackup.ts:45` `start` | IPC `system.pickBackupFile` → `shell.ts:61` open dialog filtered to `.sqlite`                                                     |
| 2   | UI  | `useRestoreBackup.ts:48-50`                                                                                                       | Cancelled → nothing. Chosen → `pendingFile` set → dialog opens (`isOpen`)                                                         |
| 3   | UI  | `RestoreBackupDialog.tsx`                                                                                                         | Shows the file name, a warning, the field "Last bill number printed" with placeholder `C1/26-27/000126` (`restoreMessages.ts:19`) |

### Part B: Check (read only; nothing is changed)

| #   | Tag  | Code                                              | What happens                                                                                                                                                            |
| --- | ---- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4   | UI   | `useRestoreBackup.ts:57`                          | Typing bumps `numberVersion` and **forgets any plan** (Restore disabled again)                                                                                          |
| 5   | UI   | `:78` `check` → `:64` `runStep`                   | busy; IPC `backup.planRestore {filePath, lastIssuedBillNo?}` (blank → field left out)                                                                                   |
| 6   | IPC  | `systemHandlers.ts:30`                            | Zod `backupPlanRestoreInput`                                                                                                                                            |
| 7   | SVC  | `main/ipc/restoreCommands.ts:9` `planRestoreFor`  |                                                                                                                                                                         |
| 8   | SVC  | → `BackupService.ts:17` `validateBackupFile`      | Not SQLite, damaged, or missing tables → `INVALID_BACKUP`                                                                                                               |
| 9   | SVC  | → `RestoreNumbering.ts:99` `planRestoreNumbering` |                                                                                                                                                                         |
| 10  | OS   | → `backupCopy.ts:23` `withBackupCopy`             | Async copy to a new OS temp folder; open the **copy**; temp folder deleted in `finally`                                                                                 |
| 11  | REPO | `BackupInspectionRepository.ts:23`                | Series C1, template, zone (older backups: default zone)                                                                                                                 |
| 12  | CORE | `RestoreNumbering.ts:52`                          | Current FY in the backup's zone: "26-27"                                                                                                                                |
| 13  | SVC  | `:61` `chooseSeries`                              | Blank → current FY, `confirmedSeq null`. Typed → `core/numberGap.ts` `parseBillNumber` → `{C1, 26-27, 126}`; wrong format, other series, or future FY → `INVALID_FIELD` |
| 14  | CORE | `:111-114` → `assertNotBeforeBackupYear`          | Typed FY earlier than the backup's newest FY → `INVALID_FIELD`                                                                                                          |
| 15  | REPO | `:116` `lastSeq`                                  | Backup's last number in that series: 120                                                                                                                                |
| 16  | CORE | `:117` `planNumberGap(120, 126)`                  | gap 121..126, `isEstimated:false`                                                                                                                                       |
| 17  | SVC  | `:120-137`                                        | Next number in the **current** FY: `C1/26-27/000127`                                                                                                                    |
| 18  | SVC  | `restoreCommands.ts:18` `toRestorePreview`        | `{nextBillNo, gapRecorded:{121,126,false}}`                                                                                                                             |
| 19  | UI   | `useRestoreBackup.ts:83-85`                       | If the typed number did not change meanwhile → keep the plan                                                                                                            |
| 20  | UI   | `restoreMessages.ts:43`                           | "The next bill will be C1/26-27/000127. Bill numbers 121 to 126 will be recorded as lost in the restore." Restore button enabled                                        |

### Part C: Restore

| #   | Tag  | Code                                             | What happens                                                                                                                                                                                                                              |
| --- | ---- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 21  | UI   | `useRestoreBackup.ts:89`                         | IPC `backup.restore {filePath, lastIssuedBillNo, confirmedPreview: <the plan shown>}`                                                                                                                                                     |
| 22  | IPC  | `systemHandlers.ts:35`                           | Zod `backupRestoreInput`                                                                                                                                                                                                                  |
| 23  | SVC  | `:39`                                            | `planRestoreFor` **again** (never trusts the page's plan)                                                                                                                                                                                 |
| 24  | SVC  | `restoreCommands.ts:46` `assertPlanIsConfirmed`  | New plan ≠ shown plan → `INVALID_BACKUP` "The backup changed after you checked it. Check the restore again."                                                                                                                              |
| 25  | OS   | `shell.ts:82` `scheduleRestore`                  | Runs in 200 ms, so the reply reaches the page first                                                                                                                                                                                       |
| 26  | UI   | `useRestoreBackup.ts:96-97`                      | Toast "Restoring… the app will restart. The next bill will be C1/26-27/000127. Bill numbers 121 to 126 are recorded as lost in the restore."; close dialog                                                                                |
| 27  | OS   | `shell.ts:26` `restoreAndRelaunch`               | `isQuitting = true`; stop backup timer; **close the live SQLite**                                                                                                                                                                         |
| 28  | SVC  | `RestoreNumbering.ts:183` `restoreWithNumbering` | Validate again; copy backup → `shopos.sqlite.restore-prep-<pid>` beside the DB                                                                                                                                                            |
| 29  | SVC  | `:38` `assertPlanMatchesCopy`                    | Copy still ends at 120? Else `INVALID_BACKUP`                                                                                                                                                                                             |
| 30  | REPO | `:141` `applyNumbering`                          | Open + **migrate** the prepared copy (old backups upgraded); **BEGIN**; `ensureSeries` (`NumberGapRepository.ts:31`), `recordGap` 121..126 with `is_estimated` (`:57`), `setLastSeq(126)` (`:98`); **COMMIT**; `wal_checkpoint(TRUNCATE)` |
| 31  | OS   | `BackupService.ts:51` `restoreBackup`            | Copy prepared → `shopos.sqlite.restore-<pid>`; delete `-wal`, `-shm`; **rename** over `shopos.sqlite`. On error remove the copy                                                                                                           |
| 32  | OS   | `RestoreNumbering.ts:197` `finally`              | Delete the prepared copy and its `-wal`/`-shm`                                                                                                                                                                                            |
| 33  | OS   | `shell.ts:43,47`                                 | `app.relaunch()`; `app.exit(0)` → the app restarts on the restored data (W1)                                                                                                                                                              |

```
Check:   pick file -> planRestore (temp copy, read, plan) -> show
Restore: restore + shown plan -> plan again == shown? -> schedule
         200 ms: close DB -> prepared copy -> same as planned?
                 -> migrate copy -> gap + counter (1 tx)
                 -> atomic rename over live DB -> relaunch
         any failure: "Restore failed" box, live DB untouched, exit
```

Before and after:

```
                 live DB before   backup file   live DB after
last bill        126              120           120
number_series    last_seq 126     120           126
bill_number_gap  -                -             121..126 lost
next bill        127              (121!)        127
```

### All cases

| Case                                                         | Where                        | User sees                                                                                                    |
| ------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Cancel the file picker                                       | step 2                       | nothing                                                                                                      |
| Not a Shop OS file / damaged                                 | step 8                       | red message "This is not a valid Shop OS backup (…)" in the dialog                                           |
| Leave the number blank                                       | step 13                      | plan: next 221, "Bill numbers 121 to 220 … That is a block of 100, because the last number was not entered." |
| Typed `C1-26-27-126` (wrong format)                          | step 13                      | "That is not a bill number in this shop's format. It looks like C1/26-27/000126."                            |
| Typed `C2/26-27/000126`                                      | step 13                      | "That bill number is in series C2, but this shop's series is C1."                                            |
| Typed `C1/27-28/000005` in 26-27                             | step 13                      | "…27-28, which has not started yet…"                                                                         |
| Typed `C1/25-26/000300`, backup has 26-27 bills              | step 14                      | "…before this backup's last bill in 26-27…"                                                                  |
| Typed `C1/26-27/000110`, backup ends at 120                  | step 16                      | "That number is older than the last number in this backup…"                                                  |
| Typed exactly 120                                            | step 16                      | plan: next 121, no lost numbers                                                                              |
| Typed `C1/25-26/000400` in May, backup ended at 380 in 25-26 | steps 16-17                  | gap 381..400 in 25-26; next bill is the 26-27 counter + 1                                                    |
| Number changed while Check runs                              | step 19                      | old answer ignored                                                                                           |
| Number changed after Check                                   | step 4                       | plan cleared; Restore disabled until Check again                                                             |
| File replaced on disk after Check                            | step 24                      | "The backup changed after you checked it. Check the restore again."                                          |
| File replaced in the 200 ms gap                              | step 29                      | "Restore failed" error box; live DB unchanged; app exits **without** restarting (start it again)             |
| Disk full during steps 28-31                                 | `finally` cleanup            | "Restore failed"; live DB unchanged; app exits                                                               |
| Close the dialog while busy                                  | `RestoreBackupDialog.tsx:37` | ignored until the step finishes                                                                              |
| Backup from before feature 0014                              | step 30 migrates it          | restored and upgraded                                                                                        |

---

## W21. The database is damaged at start-up

**Trigger:** the PC lost power mid-write; `shopos.sqlite` fails its check.

| #   | Code                                   | What happens                                                                    |
| --- | -------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | `startupSafety.ts:34`                  | `integrity_check` not `ok` → close, throw `DATABASE_CORRUPT`                    |
| 2   | `startApp.ts:111` `handleStartFailure` | Code is `DATABASE_CORRUPT` → `offerRestoreForDamagedDatabase`                   |
| 3   | `main/app/startupRecovery.ts:16`       | Native dialog "Choose a Shop OS backup to restore" (no window exists yet)       |
| 4   | `startupRecovery.ts:35`                | Chosen → `restoreBackup(file, live)` (`BackupService.ts:51`) → relaunch, exit 0 |

| Case                | User sees                                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Valid backup chosen | the app restarts on it                                                                                                                          |
| Cancelled           | "Shop OS database is damaged: … Start Shop OS again and choose a backup, or follow docs/restore-guide.md."; exit 1; damaged file left untouched |
| Chosen file invalid | "Restore failed", then the damaged-database box; exit 1                                                                                         |

This path does **not** ask for the last bill number (no window to ask in), so
it records no gap. After it, use W20 again if bills were printed after that
backup, or follow `docs/restore-guide.md`.

---

## W22. Clock and time-zone warnings

**Trigger:** app start and every screen switch.

| #   | Tag  | Code                                       | What happens                                                                         |
| --- | ---- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| 1   | UI   | `ui/app/ClockWarnings/useClockWarnings.ts` | `deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone`                  |
| 2   | UI   | same                                       | IPC `settings.clockCheck {deviceTimeZone}`                                           |
| 3   | SVC  | `SettingsService.ts:54`                    | Shop zone from the profile; `BillClockRepository.ts:14` `max(bill.billed_at)`        |
| 4   | CORE | `core/clockCheck.ts` `findClockWarnings`   | Offsets differ now → `TIME_ZONE_DIFFERS`; now < last bill → `CLOCK_BEFORE_LAST_BILL` |
| 5   | UI   | `ClockWarnings.tsx:11`                     | One warning `StatusMessage` per warning, above every screen                          |

| Case                                     | User sees                                               |
| ---------------------------------------- | ------------------------------------------------------- |
| PC zone Asia/Calcutta, shop Asia/Kolkata | nothing (same offset)                                   |
| PC zone Europe/London                    | time-zone warning; bills still dated in the shop's zone |
| PC clock set to last week                | clock-went-back warning; billing allowed                |
| Check fails                              | nothing (never blocks billing)                          |
| Fixed the PC clock                       | warning clears on the next screen switch                |

---

## W23. Change the theme

**Trigger:** Settings → Appearance → **System / Light / Dark**.

The choice is kept in the shop database (`shop_profile.theme`, spec 018
T035), with a copy in the page's `localStorage` so the **first paint** is
already the right colour before the database answers.

| #   | Tag  | Code                                                          | What happens                                                                                                        |
| --- | ---- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ui/shared/theme/ThemePicker/ThemePicker.tsx:18`              | `onChange("dark")`                                                                                                  |
| 2   | UI   | `useThemeController/useThemeController.ts:39` `setPreference` | Marks "the user chose"; state + `writeStoredPreference` (`themePreference.ts:28`) to `localStorage`                 |
| 3   | IPC  | `:44` → `themeStore/themeStore.ts:7`                          | IPC `settings.setTheme {theme:"dark"}` (`handlers.ts:175`); a failure is ignored, the choice stays for this session |
| 4   | REPO | `SettingsService.ts:46` → `SettingsRepository.ts:46`          | `UPDATE shop_profile SET theme` (CHECK: system, light or dark)                                                      |
| 5   | UI   | `themePreference.ts:9` `resolveAppearance`                    | System → light or dark from `useSystemDarkMode` (`matchMedia`)                                                      |
| 6   | UI   | `ThemeProvider`                                               | Radix `<Theme appearance>` re-renders every screen                                                                  |

At start (W1 step 17), `useThemeController.ts:20` reads the cached choice,
then `useSavedThemeSync.ts:11` asks `settings.getTheme` once:

```
database says     cache says   shown     copied to the database
dark              light        dark      -
null (never set)  light        light     light (once)
read fails        light        light     -
user clicked first             the click wins; the answer is ignored
```

| Case                                  | What happens                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| System, OS switches to dark at sunset | follows at once                                                               |
| Storage blocked                       | the database still remembers it; the first paint uses System until it answers |
| Garbage in storage                    | System (`readStoredPreference`)                                               |
| Restore an older backup               | the theme saved in that backup comes back with it                             |
| Printing                              | always light: bills are separate HTML (W13)                                   |

---

## W24. Find a past bill, reprint it, cancel it

**Trigger:** **Bills** (Ctrl/Cmd+4) → type a number, dates or a customer →
click a bill number → Print / Save PDF / **Cancel bill**.

### List and search (`bills.list`, `bills.gaps`)

| #   | Tag  | Code                                                          | What happens                                                                                                                                                                            |
| --- | ---- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ui/features/bills/BillsScreen/BillsScreen.tsx:44`            | `filter` state (number, from, to, customer); `BillsFilters.tsx:17` changes it on each key                                                                                               |
| 2   | UI   | `hooks/useBills/useBills.ts:26`                               | IPC `bills.list {number?, from?, to?, customer?, limit:100, offset:0}` (`BILLS_PAGE_LIMIT`); latest answer only (`isCurrent`)                                                           |
| 3   | IPC  | `handlers.ts:140`                                             | Zod `billsListInput`: number ≤40, customer ≤80, `from`/`to` real dates `YYYY-MM-DD`, status, limit 1..500                                                                               |
| 4   | REPO | `BillingService.ts:228` → `BillSearchRepository.ts:64` `list` | This shop; `bill_no LIKE` / `customer_name LIKE` (escaped, any case, `:28` `conditions`); `business_date` between from/to                                                               |
| 5   | REPO | same                                                          | `count(*)` total; rows newest first (`billed_at`, `created_at`, `id`); page size capped at 500 (`:81`)                                                                                  |
| 6   | REPO | `:48` `tenderModes`                                           | Payment modes for the page in **one** query                                                                                                                                             |
| 7   | UI   | `hooks/useBillGaps/useBillGaps.ts:14`                         | Also IPC `bills.gaps` (`handlers.ts:149`) → `NumberGapRepository.ts:73` `list`: the numbers a restore lost (W20), formatted like bill numbers                                           |
| 8   | UI   | `BillsScreen.tsx:35` `listStateOf`                            | "Loading" until **both** answers are in; the bills' error shown first                                                                                                                   |
| 9   | UI   | `components/BillsTable/BillsTable.tsx:25-29`                  | Lost ranges first ("C1/26-27/000121 to C1/26-27/000126", badge **Lost in restore**), then one row per bill: number (a button), date, customer, ₹ total, **Cancelled** badge or "Posted" |

Example: `{number:"0001", from:"2026-11-01", to:"2026-11-30"}` → November
bills whose number contains "0001", newest first.

### Open and reprint (`bills.get`)

| #   | Tag | Code                                                       | What happens                                                                                                                       |
| --- | --- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 10  | UI  | `components/BillRow/BillRow.tsx:12` → `BillsScreen.tsx:61` | `setOpenBillId` → `<OpenBill>`                                                                                                     |
| 11  | UI  | `hooks/useOpenBill/useOpenBill.ts:13`                      | IPC `bills.get {id}` → `BillingService.ts:237` → `NOT_FOUND` or `{bill, lines}`                                                    |
| 12  | UI  | `components/OpenBill/OpenBill.tsx:17`                      | While loading or on error: `OpenBillPending` (message + Back)                                                                      |
| 13  | UI  | `OpenBill.tsx:21-26`                                       | The same `BillView` as after a save (W13, W14), with **Back to bills** and, for a posted bill, **Cancel bill** (`BillView.tsx:29`) |
| 14  | UI  | `BillsScreen.tsx:53` `backToList`                          | Back → close the bill and fetch the list again                                                                                     |

### Cancel (`bills.cancel`)

| #   | Tag  | Code                                                 | What happens                                                                                                                                                                                                              |
| --- | ---- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15  | UI   | `BillActions.tsx:30` → `OpenBill.tsx:26`             | Opens `CancelBillDialog` (Radix `AlertDialog`): "Cancel bill C1/26-27/000123", what it does, a required reason                                                                                                            |
| 16  | UI   | `CancelBillDialog/useCancelBill/useCancelBill.ts:22` | **Cancel bill** (enabled once the reason is not blank) → IPC `bills.cancel {id, reason}`                                                                                                                                  |
| 17  | IPC  | `handlers.ts:146`                                    | Zod `billsCancelInput` (reason ≤200)                                                                                                                                                                                      |
| 18  | SVC  | `BillingService.ts:188` `cancelBill`                 | Blank reason → `REASON_REQUIRED` "Say why the bill is being cancelled". **BEGIN**                                                                                                                                         |
| 19  | REPO | `:195`                                               | `bills.get` → `NOT_FOUND`                                                                                                                                                                                                 |
| 20  | REPO | `BillCancelRepository.ts:17` `markCancelled`         | `UPDATE bill SET status='cancelled', reason, cancelled_at WHERE id AND shop AND status='posted' RETURNING` (the trigger allows exactly this change)                                                                       |
| 21  | SVC  | `BillingService.ts:202`                              | No row updated → `ALREADY_CANCELLED`                                                                                                                                                                                      |
| 22  | SVC  | `:208-217`                                           | Every `sale` movement of the bill, **colorants of a tinted can included**: a `sale_cancel` movement **into** Shop floor + `addStockDelta(+qty)`, posted to the item's survivor if it was merged since (`finalSurvivorOf`) |
| 23  | REPO | `:219` `SalesStatRepository.recompute`               | The 90-day counts for the bill's items are worked out again                                                                                                                                                               |
| 24  | SVC  |                                                      | **COMMIT** → `{bill}` with status cancelled; then the search takes the new counts (`handlers.ts:147`)                                                                                                                     |
| 25  | UI   | `OpenBill.tsx:32`                                    | Shows the returned bill: **CANCELLED** banner with the reason; Cancel button gone                                                                                                                                         |

```
                 before cancel          after cancel
bill             posted                 cancelled, "customer returned"
stock_movement   sale  -2500 wire       sale        -2500 (unchanged)
                                        sale_cancel +2500 (new)
wire stock       97.5 m                 100 m
number 000123    used                   still used, never reissued
```

| Case                                    | Where                     | User sees                                                                            |
| --------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------ |
| No bills yet                            | `BillsScreen.tsx:27`      | "No bills yet. Save a bill from New bill and it appears here."                       |
| A search matches nothing                | same                      | "No bills match."                                                                    |
| More than 100 bills                     | `BillsScreen.tsx:18`      | "250 bills. Showing the newest 100; narrow the search to see older ones."            |
| Searching                               | `BillsScreen.tsx:60`      | lost-in-restore rows hidden (they have no date or customer)                          |
| Restore without a typed number          | step 9                    | the lost row adds "A block of 100 numbers, because the last number was not entered." |
| Reason left blank                       | step 16                   | Cancel button disabled                                                               |
| Bill cancelled on another try meanwhile | step 21                   | "This bill is already cancelled" in the dialog                                       |
| Close the dialog while it runs          | `CancelBillDialog.tsx:21` | ignored until it finishes                                                            |
| Reprint a cancelled bill                | W13                       | prints with a boxed **CANCELLED** and the reason                                     |

---

## W25. The page tries to leave, open a window, or ask for a permission

These are security guards (`main/app/`). They matter if a bug or a pasted
link ever puts foreign content in the page.

| Attempt                                            | Guard                                                         | Result                        |
| -------------------------------------------------- | ------------------------------------------------------------- | ----------------------------- |
| `window.open("https://…")`                         | `mainWindow.ts` `setWindowOpenHandler`                        | denied                        |
| Link or script navigates to `https://evil.example` | `will-navigate` → `navigationPolicy.ts` `isNavigationAllowed` | `preventDefault`; page stays  |
| Allowed page redirects elsewhere                   | `will-redirect`, same check                                   | blocked                       |
| `file:///etc/passwd`                               | path must equal the app's `index.html`                        | blocked                       |
| `getUserMedia` (camera)                            | `permissionPolicy.ts`                                         | refused (allow-list is empty) |
| A command from an iframe                           | `senderPolicy.ts` (W0)                                        | "Command refused"             |
| Inline `<script>` injected                         | CSP `script-src 'self'` (`securityHeaders.ts`)                | not run                       |
| `fetch("https://…")`                               | CSP `connect-src 'none'`                                      | blocked                       |

---

## W26. Create a family and its variants

**Trigger:** Items → **More** → **New family** → name, kind, brand, category → choose up
to 4 attributes (size, colour…) → type their values → **Preview** → untick
what is not stocked, give each kept row a price and opening stock → **Save**.

Example: family "Supreme PVC Pipe", attributes size and pressure, values
"1 inch, 2 inch" × "4 kg, 6 kg" → 4 combinations; "2 inch 4 kg" unticked → 3
variants saved.

| #   | Tag  | Code                                                                                                                                   | What happens                                                                                                                                                                                                                                                                                       |
| --- | ---- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `ItemsScreen/components/ItemsMoreMenu/ItemsMoreMenu.tsx` → `ItemsToolDialog` → `ui/features/items/NewFamilyDialog/NewFamilyDialog.tsx` | **More** remembers the chosen tool and shows its dialog outside the menu, so it stays open after the menu closes; `NewFamilyDialog` opens `FamilyForm`; `hooks/useCatalogueLists.ts:28-30` reads `catalogue.units.list`, `catalogue.categories.list`, `catalogue.brands.list` for the pickers      |
| 2   | UI   | `FamilyForm/useFamilyForm/useFamilyForm.ts:32` `preview`                                                                               | IPC `families.previewVariants {axisKeys, axisValues}`                                                                                                                                                                                                                                              |
| 3   | SVC  | `FamilyService.ts:55` → `core/catalogue/variantCombinations.ts`                                                                        | Every combination with its `axisSignature`; more than 4 attributes, an unknown one, one used twice → error; more than 500 combinations (`MAX_COMBINATIONS`) → error. Nothing is saved                                                                                                              |
| 4   | UI   | `usePreviewRows.ts`                                                                                                                    | One row per combination: tick, price, opening stock. A base paint also shows its paint fields (`components/PaintFields`)                                                                                                                                                                           |
| 5   | UI   | `useFamilySave.ts:24` `save`                                                                                                           | `familyDraft.ts` `buildCreateInput` checks the page's rules; errors → listed, stop                                                                                                                                                                                                                 |
| 6   | UI   | `useFamilySave.ts:32` → `useDuplicateCheck.ts:24`                                                                                      | IPC `items.checkDuplicates {draft}` per kept variant → `DuplicateService.ts:17` → `core/search/likelyDuplicates.ts` `findLikelyDuplicates`: **same attributes** in the same brand and category, or a **similar name** (words in any order; edit distance ≤2 or 60% shared trigrams)                |
| 7   | UI   | `useFamilySave.ts:33`                                                                                                                  | Any found → `DuplicateWarning` lists them with **Open existing** and **Save anyway**; the check failing never blocks the save                                                                                                                                                                      |
| 8   | IPC  | `useFamilySave.ts:34` → `familyHandlers.ts:49`                                                                                         | IPC `families.create {family, variants}`                                                                                                                                                                                                                                                           |
| 9   | SVC  | `FamilyService.ts:67` `create`                                                                                                         | **BEGIN**; another family with this name → `DUPLICATE_NAME`                                                                                                                                                                                                                                        |
| 10  | REPO | `FamilyRepository.insertFamily`                                                                                                        | `INSERT item_family` (kind, brand, category, axis keys, spec)                                                                                                                                                                                                                                      |
| 11  | SVC  | `familyWrites.ts:58` `insertVariants`                                                                                                  | Units must be the shop's (`assertUnits`); `variantRows.ts:93` `toVariantRows`: each variant's axes cleaned, its name from the category's title template or "family + values" (`variantName`, `:27`), its signature unique in the family (`DUPLICATE_SIGNATURE`), quantity rules (`assertQuantity`) |
| 12  | REPO | `FamilyRepository.insertVariant`                                                                                                       | `INSERT item_variant` per kept row, code from `nextItemCode` (`ITM-0002`…)                                                                                                                                                                                                                         |
| 13  | REPO | `familyWrites.ts:80` `writeOpeningStock`                                                                                               | Opening ≠ 0: `opening` movement + stock cache, as in W4                                                                                                                                                                                                                                            |
| 14  | SVC  | `FamilyService.ts:80`                                                                                                                  | **COMMIT**, then `search.refreshVariant` puts the family in the bill search (W28)                                                                                                                                                                                                                  |
| 15  | UI   | `ItemsScreen.tsx:49-51`                                                                                                                | `onSaved` → reload the list                                                                                                                                                                                                                                                                        |

```
values typed --previewVariants--> 4 rows (nothing saved)
untick one, prices --checkDuplicates--> "PVC Pipe Supreme" looks the same?
     |                                    Open existing | Save anyway
     v
families.create  BEGIN  family -> 3 variants -> opening movements  COMMIT
                 then the search index re-reads the family
```

| Case                           | Where                                | User sees                                                     |
| ------------------------------ | ------------------------------------ | ------------------------------------------------------------- |
| 5 attributes                   | step 3                               | "A family can have at most 4 variant attributes"              |
| 30 × 20 values                 | step 3                               | too many combinations (limit 500)                             |
| A value with `\|`              | `core/catalogue/axisSignature.ts:32` | "The value for size cannot contain \"\|\""                    |
| "pvc pipe supreme" exists      | step 6                               | the warning; **Open existing** searches the Items list for it |
| Name of an existing family     | step 9                               | "A family called Supreme PVC Pipe already exists"             |
| Unit not in the shop           | step 11                              | refused; nothing saved                                        |
| Opening "2.5" on a pcs variant | step 11                              | "whole numbers only"; nothing saved                           |

---

## W27. Add variants to a family

**Trigger:** Items → **⋯** on an item's row → **Add variants** →
add values → **Preview** → tick the new ones → **Save**.

| #   | Tag | Code                                                                | What happens                                                                                                                                                                              |
| --- | --- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `ItemRowActions.tsx:9-11` → `ItemRowDialog`                         | The menu entry is on every row that has a family, including an item added in W4 (a family with no attributes). For such a family the dialog has no Save button (`AddVariantsForm.tsx:17`) |
| 2   | UI  | `items/AddVariantsForm/hooks/useFamilyDetail/useFamilyDetail.ts:12` | IPC `families.get {id}` (`FamilyService.ts:84`): family, variants, conversions, barcodes, search names                                                                                    |
| 3   | UI  | `AddVariantsForm/hooks/useAddVariants/useAddVariants.ts:24-26`      | The values the family already has are filled in                                                                                                                                           |
| 4   | UI  | `:28-35`                                                            | IPC `families.previewVariants`; `newCombinations` keeps only combinations the family **does not** have; none → "nothing new"                                                              |
| 5   | UI  | `hooks/useAddVariantsSave/useAddVariantsSave.ts:26`                 | IPC `families.addVariants {familyId, variants}`                                                                                                                                           |
| 6   | SVC | `FamilyService.ts:135`                                              | **BEGIN**; family missing → `NOT_FOUND`; `insertVariants` (W26 step 11, with the existing signatures, so a repeat → `DUPLICATE_SIGNATURE`); **COMMIT**; search refresh                    |
| 7   | UI  | `ItemsScreen.tsx:153-157`                                           | Toast "3 variants added."; a reply that arrives late closes only **its own** dialog, never one opened since                                                                               |

---

## W28. The bill search index (`items.search`)

The bill search (W8) never runs SQL per key press. Main keeps every variant's
names and codes in memory and ranks them in `@shopos/core`.

| #   | Tag  | Code                                                       | What happens                                                                                                                                                                                            |
| --- | ---- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | SVC  | `startApp.ts:67-68`                                        | At start: `rebuildItemSalesStats` (bills of the last 90 days per item), then `new SearchService` → `rebuild` (`SearchService.ts:102`) reads every live variant (`SearchSourceRepository`)               |
| 2   | CORE | `core/search/rankSearchMatches.ts:40` `prepareSearchEntry` | Each entry once: names (variant, family, search names) split into normalised words; codes (item code, barcodes) normalised                                                                              |
| 3   | IPC  | `familyHandlers.ts:65`                                     | Zod `itemsSearchInput`                                                                                                                                                                                  |
| 4   | SVC  | `SearchService.ts:65` `searchRows` → `:56` `search`        | Rebuild first if marked; at the first search of a new shop day, rebuild the 90-day counts (`:47`)                                                                                                       |
| 5   | CORE | `rankSearchMatches.ts:131` `entryTier`                     | Per entry, its best tier: **code** (the whole query equals a code) < **whole word** < **prefix** < **fuzzy** (a typo: none under 4 letters, 1 for 4 to 7, 2 for 8 or more). Every query word must match |
| 6   | CORE | `:170` `collapseFamilies`                                  | A family of several variants becomes **one row**, ranked by its best variant and the bills of all; a scanned code keeps its variant row                                                                 |
| 7   | CORE | same file                                                  | Order: tier, then more bills in 90 days, then list order                                                                                                                                                |
| 8   | SVC  | `searchRows.ts:11` `toSearchRows`                          | First 8 → rows: a variant row carries its `Item`; a family row carries kind, lowest price, total stock of live variants                                                                                 |

What keeps it current (each called by the writer, after its commit):

| Write                                                                      | Refresh                                                         |
| -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `items.create`, `items.update`                                             | `handlers.ts:114,117` `searchRefreshedAfter` → `refreshVariant` |
| `families.create`, `addVariants`, `update`, `variants.update`, `setActive` | `FamilyService` → `refreshVariant`                              |
| `variants.setBarcodes`, `setSearchNames`                                   | `VariantCodesService` → `refreshVariant`                        |
| `items.merge`, `items.merge.reverse`                                       | `MergeService` → `refreshAfterMerge` (both families)            |
| `import.items.commit`                                                      | `ImportService.ts:95` → `refreshAll`                            |
| `bills.save`, `bills.cancel`                                               | `handlers.ts:138,147` → `refreshSalesCounts`                    |

If a refresh throws, the write is already committed. What happens next differs:

| Writer                                                                         | Reply to the screen                     | Search index                       |
| ------------------------------------------------------------------------------ | --------------------------------------- | ---------------------------------- |
| `bills.save`, `bills.cancel` (`salesCountsRefreshedAfter.ts:8`), `items.merge` | success                                 | marked; rebuilt on the next search |
| `items.create`, `items.update` (`searchRefreshedAfter.ts:9`)                   | success, with a console warning         | stale until the next start         |
| families, variants, names and barcodes, merge reverse, item import             | **failure**, although the data is saved | stale until the next start         |

```
query "cooper wire"   words [cooper, wire]
  Copper wire 1.5 sq mm  cooper~copper (1 typo), wire whole -> fuzzy
  Wire nut               cooper matches nothing            -> out
query "ITM-0016"  equals that item's code                  -> code
rank: tier, then bills in 90 days, then list order
```

| Case                           | What happens                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| A refresh throws after a merge | the index is marked; the next search rebuilds it (`SearchService.ts:80`)                            |
| Shop open past midnight        | first search of the new day re-ranks by the new 90 days                                             |
| 50,000 variants                | each query word's verdict per distinct name word is cached; inside the 0.2 s budget (spec 002 T025) |

---

## W29. Choose a variant from the grid

**Trigger:** New bill → choose a **family** row (W8).

| #   | Tag | Code                                              | What happens                                                                                                                           |
| --- | --- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `billing/VariantGrid/useFamilyGrid.ts:11`         | IPC `families.grid {familyId}`                                                                                                         |
| 2   | SVC | `FamilyService.ts:100` `grid`                     | Live (not merged) variants → `core/catalogue/variantGrid.ts:51` `buildVariantGrid`: attribute 1 on rows, 2 on columns, 3 and 4 as tabs |
| 3   | UI  | `VariantGrid/components/GridCell/GridCell.tsx:11` | Each cell: "1 inch 4 kg: ₹120.00, 30 in stock"; "Negative stock", "Inactive" (disabled), empty "Not stocked"                           |
| 4   | UI  | `GridCell.tsx:34` → `NewBillScreen.tsx:139-142`   | Click → close the grid, add the line (W8 step 9)                                                                                       |

---

## W30. Scan a barcode on the bill

**Trigger:** the scanner types `8901234567890` into the search box and presses
Enter.

| #   | Tag  | Code                                                        | What happens                                                                                                                                    |
| --- | ---- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `BillSearchBox.tsx:23`                                      | Enter, and the text looks like a code (`scannedCode.ts:4`) → `onEnterCode`                                                                      |
| 2   | UI   | `NewBillScreen/hooks/useBarcodeEntry/useBarcodeEntry.ts:13` | IPC `items.lookupBarcode {code}` (`mergeHandlers.ts:28`)                                                                                        |
| 3   | SVC  | `BarcodeService.ts:36` `lookup`                             | **BEGIN**; `BarcodeRepository.ts:18` `ownersOf(code)`; each owner followed to its survivor if merged (`BarcodeService.ts:13` `finalSurvivorOf`) |
| 4   | REPO | `BarcodeService.ts` `findAndReport`                         | Two or more items → `ExceptionRepository.ts:24` `openOnce` a `duplicate_barcode` issue (once per code) (W42)                                    |
| 5   | UI   | `useBarcodeEntry.ts:14-16`                                  | None → fall back to the highlighted search row; one → add it; several → `BarcodeChooser` "Code 8901234567890 is on more than one item"          |

| Case                       | User sees                                 |
| -------------------------- | ----------------------------------------- |
| Code of a merged-away item | the survivor is added                     |
| Lookup fails               | treated as "none": the search row is used |

---

## W31. Search names and barcodes of an item

**Trigger:** Items → **⋯** on a row → **Names and codes** → add "pipe 1 inch" (Hinglish, other
name) and barcode `8901234567890` → **Save**.

| #   | Tag | Code                                                         | What happens                                                                                                                                                                                                                                           |
| --- | --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | UI  | `items/ItemNamesPanel/hooks/useItemCodes/useItemCodes.ts:36` | IPC `families.get` → this item's names and codes; editing waits until they load                                                                                                                                                                        |
| 2   | UI  | `:51`                                                        | IPC `variants.setSearchNames {variantIds:[id], names}` (`mergeHandlers.ts:49`)                                                                                                                                                                         |
| 3   | SVC | `VariantCodesService.ts:62`                                  | **BEGIN**; a merged-away item → `ALREADY_MERGED` "edit that one" (`requireEditable`); `SearchNameRepository.ts:47` `replaceFor`; **COMMIT**; search refresh                                                                                            |
| 4   | UI  | `useItemCodes.ts:52`                                         | IPC `variants.setBarcodes {variantId, barcodes}`                                                                                                                                                                                                       |
| 5   | SVC | `VariantCodesService.ts:38`                                  | Each code 1 to 48 digits, letters or hyphens, else `INVALID_BARCODE`; **BEGIN**; `BarcodeRepository.ts:42` `replaceFor`; `reportShared`: another item already has the code → `duplicate_barcode` issue, and it is returned in `sharedWith`; **COMMIT** |
| 6   | UI  | `useItemCodes.ts:53-55`                                      | No shared code → close. Shared → stay open: "8901234567890 is also on MCB 16A. It is listed in Data issues."                                                                                                                                           |

A shared code is allowed (two pack sizes printed with one code happens), so
it is reported, not refused. The bill asks which item (W30).

---

## W32. Other units: sell wire by the roll

**Trigger:** Items → **⋯** on "Copper wire 1.5 sq mm" (metre) → **Units** → add "roll
holds 90" → **Save**. Then on a bill, pick **roll** on the line.

| #   | Tag  | Code                                                                      | What happens                                                                                                                             |
| --- | ---- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `items/UnitsDialog/useItemConversions.ts:11`                              | IPC `families.get` → this item's conversions                                                                                             |
| 2   | UI   | `items/UnitConversions/useUnitConversions/useUnitConversions.ts:22`       | IPC `variants.setConversions {variantId, conversions:[{uomCode:"roll", factorMilli:90000}]}`                                             |
| 3   | SVC  | `FamilyService.ts:172`                                                    | **BEGIN**; the base unit listed → `BASE_UNIT_LISTED`; a unit the shop lacks → `UNKNOWN_UNIT`; `ConversionRepository.replace`; **COMMIT** |
| 4   | UI   | `billing/NewBillScreen/hooks/useLineConversions/useLineConversions.ts:20` | On the bill, each new line reads its item's conversions once (`families.get`); the line gets a unit choice                               |
| 5   | CORE | `core/draftBill.ts:95-110`                                                | "2" roll → 2 × 90 = 180 m shown beside the line "(180 metre)"; the rate stays **per metre**, so the amount is 180 × ₹120.50              |
| 6   | SVC  | W12 step 10                                                               | Saved as 180 m of stock; the line keeps "2 roll" as typed                                                                                |

```
line typed      stock_movement     bill_line
2 roll          sale -180000       qty 180 m, entered 2 roll
```

---

## W33. Merge two items that are the same

**Trigger:** Items → **⋯** on "pvc pipe 1in" (the duplicate) → **Merge** → find
"Supreme PVC Pipe 1 inch" (the one to keep) → reason → **Merge**.

| #   | Tag  | Code                                                                | What happens                                                                                                       |
| --- | ---- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | UI   | `items/MergeDialog/hooks/useSurvivorSearch/useSurvivorSearch.ts:13` | IPC `items.list` (20); only other items in the **same unit** are offered                                           |
| 2   | UI   | `MergeDialog/hooks/useMergeForm/useMergeForm.ts:31`                 | No item chosen or no reason → message. IPC `items.merge {survivorId, mergedId, reason}`                            |
| 3   | SVC  | `MergeService.ts:43`                                                | Blank reason → `REASON_REQUIRED`; same item → `SAME_ITEM`; **BEGIN**                                               |
| 4   | SVC  | `MergeService.ts` `readPair`                                        | Missing → `NOT_FOUND`; either already merged → `ALREADY_MERGED`; different units → `UNIT_MISMATCH`                 |
| 5   | REPO | `moveEverything` → `MergeRepository.ts:26` `balancesOf`             | The duplicate's stock per location and batch; the survivor's new stock must obey its decimal rule                  |
| 6   | REPO | `VariantCodesRepository.ts:22` `moveNoncolliding`                   | Its barcodes and search names move to the survivor (ones the survivor already has stay)                            |
| 7   | REPO | `MergeRepository.ts:149` `insertLog`                                | `INSERT item_merge_log` (what moved, ids of moved rows, reason, reversible for 30 days, was it active)             |
| 8   | REPO | `merge/moveLoggedStock.ts:12` → `MergeRepository.ts:55` `moveStock` | Per balance: `merge_out` from the duplicate, `merge_in` to the survivor, both naming the log; stock caches updated |
| 9   | REPO | `MergeRepository.ts:105,118`                                        | Batches reassigned; the duplicate gets `merged_into_id` and is made inactive. **No row is deleted**                |
| 10  | SVC  |                                                                     | **COMMIT**; `refreshAfterMerge` (a failure there only marks the index for a rebuild)                               |
| 11  | UI   | `ItemsScreen.tsx:148-151`                                           | Toast "Merged into Supreme PVC Pipe 1 inch"; reload                                                                |

```
before                         after
pvc pipe 1in   stock 4         stock 0, merged_into -> Supreme, inactive
Supreme 1 inch stock 10        stock 14
stock_movement                 merge_out -4 (pvc)  merge_in +4 (Supreme)
old bills                      unchanged: still name "pvc pipe 1in"
```

After a merge, everything that meets the old id follows it to the survivor
(`finalSurvivorOf`): a bill cancel (W24), a scan (W30), a formula on a merged
can (W35), the item history (W41).

---

## W34. Reverse a merge

**Trigger:** Items → **More** → **Merge log** → **Reverse** on a row → reason →
**Confirm**.

| #   | Tag  | Code                                                   | What happens                                                                                                                                                                            |
| --- | ---- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `items/MergeLog/hooks/useMergeLog/useMergeLog.ts:13`   | IPC `items.merge.list {limit:50}`: newest first, with days left                                                                                                                         |
| 2   | UI   | `MergeLog/hooks/useReverseMerge/useReverseMerge.ts:21` | Blank reason → message. IPC `items.merge.reverse {mergeLogId, reason}`                                                                                                                  |
| 3   | SVC  | `MergeService.ts:65` → `merge/reverseMerge.ts:47`      | **BEGIN**; `readReversible` (`:19`): not found, already reversed, older than 30 days (`REVERSAL_WINDOW_CLOSED`), or the survivor was merged again later (`SURVIVOR_MERGED`) → refused   |
| 4   | REPO | `reverseMerge.ts`                                      | A `reverse` log row; the **logged** quantities moved back with opposite `merge_out`/`merge_in`; batches and code rows back; the duplicate un-merged, active again only if it was before |
| 5   | SVC  |                                                        | **COMMIT**; `refreshAfterMerge`; the Items list reloads                                                                                                                                 |

| Case                                  | What happens                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 2 of the 4 pipes sold after the merge | those sales stay on the survivor; the 4 logged pipes move back, so the survivor may go negative and is flagged (W3) |
| Reverse twice                         | `ALREADY_REVERSED`                                                                                                  |
| Merge A→B, then B→C; reverse A→B      | `SURVIVOR_MERGED`: "Reverse that later merge first"                                                                 |

---

## W35. Tint a can on the bill

**Trigger:** New bill → choose a base paint family (W8) → type the shade
("sky") → choose it → choose the can (Base 1, 4 L) → **Add to bill**.

| #   | Tag | Code                                                         | What happens                                                                                                                                                                                                                                               |
| --- | --- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `billing/TintPicker/hooks/useTintPicker/useTintPicker.ts:14` | `useShadeSearch` + `useFamilyPacks` (`families.get`: the product's cans)                                                                                                                                                                                   |
| 2   | UI  | `shared/hooks/useShadeSearch/useShadeSearch.ts:22`           | IPC `tint.shades.search {query}` → `TintService.ts:46` → `TintRepository.ts:73`; an answer for an older query is never shown                                                                                                                               |
| 3   | UI  | `useTintPicker.ts:22-41` `choose`                            | Shade **and** can chosen → `resolveOutcome.ts:10` IPC `tint.resolve {productFamilyId, shadeId, packVariantId}`; each choice is numbered, so a slow reply for Sky Blue never lands under Rose                                                               |
| 4   | SVC | `tinting/tintResolve.ts:75` `resolveTint`                    | `formulaFor`: the can's base type and pack size → `core/tinting/resolveTintFormula.ts` picks the base can and the shade's **current** (highest version) formula. A merged can's formula is used if the survivor has none                                   |
| 5   | SVC | → `BillingService/tintedLines.ts:73` `prepareTintedLine`     | Colorants must be stocked in ml; price = `core/tinting/tintPricing.ts` `tintLinePrice`: the **shade price** if set, else base price + the **tint charge** for the can's declared size (W37); cost = base purchase + colorant ml × price per ml, or unknown |
| 6   | UI  | `FormulaArea`                                                | Shows the mix ("Blue 4 ml, Black 1.5 ml"), each colorant's stock, the price                                                                                                                                                                                |
| 7   | UI  | `TintPicker.tsx:16-19` → `tintPick.ts`                       | **Add** → `useBillForm.ts:109` `addTintedItem`: always a new line, rate = the resolved price, label with the shade name                                                                                                                                    |
| 8   | SVC | W12 steps 12, 21                                             | On save the line is checked and priced **again**; colorant ml × cans come off stock                                                                                                                                                                        |

No formula for that can → the desk offers a **custom shade**:

| #   | Tag | Code                                                         | What happens                                                                                                                                                                     |
| --- | --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9   | UI  | `TintPicker/hooks/useColorantSearch/useColorantSearch.ts:20` | Find colorants with `items.search`                                                                                                                                               |
| 10  | UI  | `TintPicker/hooks/useCustomShade/useCustomShade.ts:58`       | Name and every ml required; a ref blocks a double click. IPC `tint.customShade.save {shadeName, customerLabel?, siteLabel?, baseVariantId, lines}`                               |
| 11  | SVC | `TintService.ts:79`                                          | **BEGIN**; `requireTintable` (a base can; colorants in ml); `INSERT tint_shade` (code `C-0001`…, `TintService.ts:34`; source custom, labels) + its version-1 formula; **COMMIT** |
| 12  | UI  |                                                              | The new shade is chosen, so `tint.resolve` runs (step 3)                                                                                                                         |

```
shade + can --tint.resolve--> formula v2, mix, ₹1,510 (base ₹1,450 + ₹60)
   Add --> bill line "Apex 4L Base 1, Sky Blue" ₹1,510, tint {formulaId}
   Save --> bill_line + bill_line_tint rows; sale: can -1, Blue -4 ml...
```

| Case                            | Where  | User sees                                  |
| ------------------------------- | ------ | ------------------------------------------ |
| No base in that pack size       | step 4 | `NOT_FOUND` "No Base 1 base in 10 L"       |
| No formula for the can          | step 4 | `NO_FORMULA`, and the custom-shade form    |
| Shade has its own price         | step 5 | that price; no tint charge added           |
| No charge set for 4 L           | step 5 | base price only                            |
| Colorant stock below zero after | W12    | saved; the warning lists the colorant      |
| Tinted can on a cancelled bill  | W24    | the can and the colorants go back to stock |

---

## W36. Repeat a customer's shade

**Trigger:** New bill → type the customer "Sharma" → their shades appear
under the search → tap one.

| #   | Tag | Code                                                               | What happens                                                                                             |
| --- | --- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `billing/RepeatShades/hooks/useRepeatShades/useRepeatShades.ts:36` | 3 letters or more → IPC `tint.repeat.list {customerName}`; stale answers dropped                         |
| 2   | SVC | `tinting/tintRepeat.ts:68`                                         | Shades billed to that name (newest first) and custom shades labelled with it but never billed            |
| 3   | UI  | `useRepeatShades.ts:16` `priceOf`                                  | Tap → IPC `tint.resolve` for **today's** price                                                           |
| 4   | UI  | `:44-48`                                                           | Found → `addTintedItem`; not found → the error, and **nothing** is added (never the untinted base price) |

---

## W37. Tinting screen: charges, shades and formula versions

**Trigger:** **Tinting** (Ctrl/Cmd+5). Two tabs.

### Tint charges

| #   | Tag | Code                                                            | What happens                                                                                     |
| --- | --- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | UI  | `tinting/TintCharges/hooks/useChargeRules/useChargeRules.ts:19` | IPC `tint.charges.list`. Editing is **locked** until it loads; a failure shows Retry             |
| 2   | UI  | `TintCharges/hooks/useTintCharges/useTintCharges.ts:31`         | Each row: size, unit (L, ml, kg…), charge. Incomplete → message. IPC `tint.charges.save {rules}` |
| 3   | SVC | `TintService.ts:127` → `TintChargeRepository.ts:40`             | **BEGIN**; delete every rule, insert the new list; **COMMIT**                                    |

The lock matters: save **replaces** every rule, so saving rows that never
loaded would wipe the "4 L ₹60.00" charge.

### Shade library and formula versions

| #   | Tag | Code                                                             | What happens                                                                                               |
| --- | --- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 4   | UI  | `tinting/ShadeLibrary/ShadeLibrary.tsx:13`                       | `useShadeSearch` (W35 step 2); choose a shade                                                              |
| 5   | UI  | `ShadeLibrary/hooks/useFormulaVersions/useFormulaVersions.ts:13` | IPC `tint.formulas.list {shadeId}` → `TintService.ts:118`: every version per can, newest first, with dates |

`tint.formula.saveVersion` (`TintService.ts:62`: the next version for a shade
and can) is in the contract and tested, but **no screen calls it yet**.
Formulas are never edited: a change is a new version, and old bills keep the
version they used.

---

## W38. Import items from a file

**Trigger:** Items → **More** → **Import** → Items → choose `items.xlsx` → read the
preview → (tick "Leave out rows with errors") → **Import**.

| #   | Tag  | Code                                                           | What happens                                                                                                                                                                                                                             |
| --- | ---- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `import/ImportPreview/hooks/useImportFile/useImportFile.ts:19` | IPC `import.pickFile` → `.csv`, `.xlsx` or `.xls` dialog                                                                                                                                                                                 |
| 2   | UI   | `:25`                                                          | IPC `import.items.preview {filePath}`                                                                                                                                                                                                    |
| 3   | SVC  | `ImportService.ts:61` → `readImportFile.ts:22`                 | Wrong extension → `UNSUPPORTED_FORMAT`; over 10 MB → `FILE_TOO_LARGE`; unreadable → `UNREADABLE_FILE`; `sheetRows.ts:27` reads the first sheet                                                                                           |
| 4   | CORE | `core/import/itemImportRows.ts`                                | Columns `Family, Kind, Brand, Category, Unit, Price, …, Opening stock, HSN` + attribute columns (`core/import/importColumns.ts:11`); `Family, Unit, Price` required; rows grouped into families; each problem → `{row, column, message}` |
| 5   | SVC  | `import/itemPreview.ts:46` `compareWithShop`                   | Rows already in the shop are skipped (`alreadyInShop`); clashes with an existing family become errors; `findImportDuplicates` lists likely duplicates                                                                                    |
| 6   | SVC  | `PreviewStore.ts:13`                                           | The checked rows are kept **in main** for 30 minutes; the page gets only a `previewId` and the counts. **Nothing is saved**                                                                                                              |
| 7   | UI   | `ImportPreview`                                                | "48 rows ready, 2 with errors" with each error's row and column; Import enabled when no errors, or errors left out                                                                                                                       |
| 8   | UI   | `useImportFile.ts:42`                                          | IPC `import.items.commit {previewId, excludeErrorRows?}`                                                                                                                                                                                 |
| 9   | SVC  | `ImportService.ts:84`                                          | Unknown or expired preview → `PREVIEW_EXPIRED`; errors not left out → `PREVIEW_HAS_ERRORS`                                                                                                                                               |
| 10  | SVC  | → `commitFamilies.ts:66`                                       | **ONE transaction** for the whole file: new families via `FamilyService.create`, new variants of existing families via `addVariants` (W26, W27; nested as savepoints)                                                                    |
| 11  | SVC  | `ImportService.ts:94-95`                                       | **COMMIT**; forget the preview; `search.refreshAll`                                                                                                                                                                                      |
| 12  | UI   | `ItemsScreen.tsx:45`                                           | "12 families and 48 items added"; reload                                                                                                                                                                                                 |

| Case                                                     | What happens                                                                                                                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One bad row among 500                                    | preview shows it; nothing saved until fixed or left out                                                                                                                                        |
| Import the same file twice                               | second time: every row "already in the shop", nothing added                                                                                                                                    |
| Another family with that name appeared after the preview | `commitFamilies.ts:57` refuses: `PREVIEW_EXPIRED` "The shop's items changed since this preview. Open the file again"                                                                           |
| A row fails in the commit                                | the whole file rolls back                                                                                                                                                                      |
| The commit succeeds but `search.refreshAll` throws       | the rows **stay saved** and the screen shows an error; the preview is already forgotten, so retrying it gives `PREVIEW_EXPIRED` (opening the file again shows the rows as already in the shop) |

---

## W39. Import shades from a file

**Trigger:** Items → **More** → **Import** → Shades → choose the shade card file.

Columns: `Shade code, Shade name, Brand, Base type, Pack, Colorant, ml`; one
row per colorant of one formula (`core/import/shadeImportRows.ts`).

| #   | Tag | Code                                                          | What happens                                                                                                                                                                                                                                                                                                                                                                        |
| --- | --- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `useImportFile.ts:26`                                         | IPC `import.shades.preview`                                                                                                                                                                                                                                                                                                                                                         |
| 2   | SVC | `ImportService.ts:100` → `shadeImport.ts:22` `checkShadeFile` | Rows read and grouped (`core/import/shadeBrandMerge.ts`: by brand and code, one shade per code); `shadeMatch.ts:72` `matchShade` finds the cans: the file's **Brand** cell must be the **base paint family's name** ("Royale", not "Asian Paints"), then base type and pack. Colorants are found by name across the shop, whatever their brand. The shade takes that family's brand |
| 3   | SVC | `shadePlan.ts:30` `planShades`                                | For each shade: new, or a new formula version of a library shade the shop has (`TintRepository.ts:48` `findLibraryShade`)                                                                                                                                                                                                                                                           |
| 4   | UI  |                                                               | Counts of shades, formulas and errors                                                                                                                                                                                                                                                                                                                                               |
| 5   | SVC | `ImportService.ts:117` → `shadeImport.ts:61` `saveShades`     | Same preview rules as W38; `assertStillLive` (every can and colorant still there and not merged, else `PREVIEW_EXPIRED`); **one transaction**                                                                                                                                                                                                                                       |

---

## W40. Print shelf labels

**Trigger:** Items → **More** → **Labels** → find and tick items → layout (A4 sheet of 65,
or one label) → kind (barcode or shelf price) → **Save PDF** or **Print**.

| #   | Tag | Code                                                        | What happens                                                                                                           |
| --- | --- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `labels/LabelPrint/hooks/useLabelItems/useLabelItems.ts:14` | IPC `items.list` to find items                                                                                         |
| 2   | UI  | `LabelPrint/hooks/useLabelOutput/useLabelOutput.ts:22-24`   | PDF: `system.pickPdfPath {defaultName:"labels.pdf"}`, then IPC `labels.exportPdf {variantIds, layout, kind, filePath}` |
| 3   | UI  | `:31`                                                       | Print: IPC `labels.print {variantIds, layout, kind}`                                                                   |
| 4   | SVC | `LabelService.ts:57` `html`                                 | Each id → code, name, price, declared size, location; none found → `NO_ITEMS`                                          |
| 5   | SVC | `labels/labelHtml.ts:62` `renderLabelsHtml`                 | HTML; a barcode label draws Code 128 as SVG (`barcodeSvg.ts:10` → `core/barcode/code128.ts`)                           |
| 6   | OS  | `electronRenderer`                                          | As for bills (W13, W14): A4 for the sheet, label width for a single                                                    |

| Case                    | User sees                                    |
| ----------------------- | -------------------------------------------- |
| PDF folder not writable | `WRITE_FAILED` "Could not create the PDF: …" |
| Printer fails           | `PRINT_FAILED` "The labels did not print: …" |
| Print                   | "65 labels sent to the printer"              |

---

## W41. An item's history

**Trigger:** Items → **⋯** on a row → **History**.

| #   | Tag  | Code                                                          | What happens                                                                                                                                            |
| --- | ---- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI   | `items/ItemHistory/hooks/useItemHistory/useItemHistory.ts:13` | IPC `items.history {variantId}`                                                                                                                         |
| 2   | SVC  | `ItemHistoryService.ts:24`                                    | Missing → `NOT_FOUND`; the item **plus every item merged into it** (following merge chains)                                                             |
| 3   | REPO | `HistoryRepository` `eventsOf`                                | Their stock movements, newest first (`:64`), each with its bill number or merge log; kind: opening, bill, bill cancel, adjustment, merge, merge reverse |
| 4   | UI   | `ItemHistory`                                                 | One row per event: date, what, quantity, bill number                                                                                                    |

---

## W42. Data issues

**Trigger:** Items → **More** → **Data issues** → Open / Resolved tabs → **Resolve** with a
note.

| #   | Tag | Code                                                       | What happens                                                                                                                |
| --- | --- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 1   | UI  | `items/DataIssues/hooks/useDataIssues/useDataIssues.ts:12` | IPC `exceptions.list {status}` on each tab change                                                                           |
| 2   | SVC | `DataIssueService.ts:32`                                   | `ExceptionRepository.ts:57` `list`, then the items' names                                                                   |
| 3   | UI  | `DataIssues/hooks/useResolveIssue/useResolveIssue.ts:21`   | IPC `exceptions.resolve {id, note}` (note required, ≤200)                                                                   |
| 4   | SVC | `DataIssueService.ts:38`                                   | **BEGIN**; missing → `NOT_FOUND`; `ExceptionRepository.ts:82` `resolve` (a second resolve keeps the first note); **COMMIT** |

Today the only kind is `duplicate_barcode`, raised once per code by W30 and
W31 (`ExceptionRepository.ts:24` `openOnce`).
