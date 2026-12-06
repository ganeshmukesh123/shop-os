# Quickstart: Machine-tinted paint

Run in the demo shop: `pnpm dev:demo` (see `docs/onboarding/demo-walkthrough.md`). Amounts are from the demo shop; shade names are examples.

## 1. Tinted can (M2, M3)
1. Search "Apex", open the tint desk on White 4 L (₹1,700.00), choose Tinted can.
2. Brand shows Asian Paints. Pick shade AP-7890 (add it if absent), type ₹1,845.00, quantity 2.
3. Expected: line ₹3,690.00 with the shade shown; save; White 4 L stock falls by 2; no colorant stock changes; the line says Not returnable; the printed bill shows "Shade: Asian Paints AP-7890".
4. Bill another can of the same shade: ₹1,845.00 is suggested with its date.

## 2. Tint only (M2, M3)
1. Choose Tint only, pick AP-7895, type ₹350.00.
2. Expected: no default amount; line ₹350.00; after save no stock movement exists for it; it does not appear in item search or stock lists; cancel the bill and no stock entry is written for it.

## 3. Plain can (M2, M3)
1. Choose Plain can on White 4 L.
2. Expected: ₹1,700.00, no shade, returnable like any line.

## 4. Shade add and checks (M3)
1. Search a code that does not exist, add it as `ap-7890 ` (lower case, space): saved as AP-7890; adding it again is refused and names the existing shade.
2. Type ₹0.00: Add stays off. Type ₹1,500.00 on White 4 L: a warning shows and the line can still be added. With White 4 L at 0 stock: flagged, still allowed.

## 5. Shades tab (M4)
Filter Asian Paints, search 78, add a shade, and see last price after a bill. With no formula anywhere, no formula column shows.

## 6. Selectable import preview (M5)
Import `sample-shade-file.csv` or a 40-row item file: the preview lists rows with results; untick 5; save; exactly the ticked rows are saved. Error rows cannot be ticked. Select all and clear work across the whole file. An expired preview is refused.

## Regression
Old bills print the same; a formula-tinted bill still saves and cancels; `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm test:e2e` pass.
