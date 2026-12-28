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

## Measurements to record (research)

- O1: rows visible on 1,366 × 768 with roomier `--space-3` rows (SC-002 amended in PR #333; record actual count in T058).
- O2: time of `items.counts` and the first `items.listRows` page with 50,000 items (target 0.2 s).
