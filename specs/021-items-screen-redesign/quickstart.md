# Quickstart: check the Items screen redesign (spec 021)

## Before

```
pnpm install
pnpm build && pnpm test:e2e     # automated walk of each story
pnpm dev:demo                   # by hand, on the demo shop
```

Check each scenario in **Light and Dark** (Settings → Theme) and with the side menu both expanded and collapsed.

## Scenarios

| # | Story | Do | Expect |
|---|---|---|---|
| 1 | US1 | Open Items | 4 tiles with counts; "All active items" pressed; each tile's count equals its list's length |
| 2 | US1 | Sell Putty Knife on New bill, then `Ctrl/Cmd+1` | "Needs correction" counts it; the side menu shows the same number |
| 3 | US1 | Choose "Inactive", reactivate Tube Light 40W from ⋯ | it leaves the list; Inactive and All active items change at once |
| 4 | US2 | Look at any item row | name, then code · unit; price and "N pcs" in their columns |
| 5 | US2 | Click the search, type an item code, then `nal` | found by code; "nal" finds Bib Tap Brass 15mm |
| 6 | US3 | By family: open the PVC Pipe family row | one row before; a grid after, laid out as the bill's |
| 7 | US3 | Right-click a grid cell, choose Adjust stock | Adjust stock opens for that cell's item (no single-key shortcuts per owner decision 2026-12-07 — keys come back with their own spec) |
| 8 | US3 | Choose Flat list, quit, start again | opens on Flat list (kept per computer) |
| 9 | US4 | Edit family on a paint family: change one price, untick one item, add a size with a price and opening 2 | summary "1 price changed · 1 deactivated · N new"; after Save, the grid shows all of it; History of the new item shows one opening movement of 2 |
| 10 | US4 | Open a bill saved before scenario 9 | same lines, prices and total as before |
| 11 | US4 | Add a value that makes an existing combination, Save | nothing saved; the row says why |
| 12 | US4 | Change a price, press Esc | asks before discarding |
| 13 | Edge | 1,024 px window, menu expanded | tiles wrap or fit; the table scrolls in its box, not the page |

## Results, 2026-12-07 (T058)

Built demo app (`SHOPOS_DEMO_DATA=1`), 1,366 × 768, then 1,024 × 768; menu expanded and collapsed; Light, Dark and greyscale. Driven by Playwright and checked on screenshots.

| # | Result |
|---|---|
| 1 | Pass. All active items 36 → 36 items in 27 rows; Needs correction 1 → 1 item; Families 3 → 12 items in 3 rows; Inactive 1 → 1 item |
| 2 | Pass. Putty Knife was already at −1 (a demo bill), so the sale takes it to −2 and the count stays 1 item; the side menu shows "1 Needs correction" |
| 3 | Pass. Tube Light 40W reactivated: All active items 36 → 37, Inactive 1 → 0 at once |
| 4 | Pass. "Anchor switch 6 A", "ITM-0018 · pcs", 35.00, 15 pcs |
| 5 | Pass. ITM-0018 finds Anchor switch 6 A; "nal" finds Bib Tap Brass 15mm |
| 6 | Pass. PVC Pipe 3 m: one row, then a 3-cell grid |
| 7 | Pass. Right-click 3/4 inch: menu Adjust stock, Edit, Units, Names and codes, History, Add variants, Merge, Deactivate; Adjust stock opens for PVC Pipe 3/4 inch 3 m |
| 8 | Pass. Flat list still chosen after quitting and starting again |
| 9 | Pass. "1 price changed · 1 deactivated · 4 new"; after Save the row reads "3 base paints × 3 pack sizes · 8 items, 430.00 – 4,000.00, 46 pcs" |
| 10 | Covered by test (`FamilyService.saveEdit.test.ts` verifies existing `bill_line` rows keep their saved name, price and total in SQLite after Edit family). Manual demo run checked bill C1/26-27/000009 ("Cash ₹60.00 Posted", Putty Knife); opening an edited Apex demo bill (`000001`/`000004`/`000008`) on screen is tracked with the pre-go-live packaged quickstart run |
| 11 | Covered by test (`editFamily.test.tsx`, "saves nothing when another person added the same size first"): nothing saved, the row says why |
| 12 | Pass. Esc with a changed price asks; Discard closes |
| 13 | Pass. No sideways page scroll at 1,024 px, menu expanded or collapsed (table scrolls inside its box); the family price range wraps to two lines ("430.00 – / 4,000.00") |
| Themes | Pass. Light, Dark and greyscale: every status has a word ("Needs correction: stock below zero", ⚠ on its tile, "Inactive") |

## Measurements to record (research)

- O1: measured 8 rows visible on 1,366 × 768 with roomier `--space-3` rows (62 px rows; SC-002 amended in PR #333; see `research.md` O1).
- O2: measured on MacBook in-memory SQLite (all queries < 0.2 s; see `research.md` O2); Windows on-disk shop-PC benchmark remains open for pre-go-live verification.
