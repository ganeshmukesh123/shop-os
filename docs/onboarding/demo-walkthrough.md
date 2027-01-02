# Demo walkthrough: see every flow with data

`pnpm dev:demo` starts the dev app on a made-up hardware and paint shop, so
every screen has something to click. Code for each flow is in
[`code-walkthroughs.md`](code-walkthroughs.md); the numbers `W…` below point
there.

## Start, and start over

```
pnpm dev:demo
   |
   v
dev server + SHOPOS_DEMO_DATA=1
   |
   v
shopos-demo.sqlite has no items?  --yes-->  seedDemoShop (real services)
   |                                              |
   no (your changes are kept)                     |
   v                                              v
window opens  <-----------------------------------+
```

- Your own `pnpm dev` data (`shopos-dev.sqlite`) and the real shop database are
  not touched. The switch is ignored outside the dev server.
- On a Mac the file is
  `~/Library/Application Support/@shopos/desktop/shopos-demo.sqlite`.
- **Start over:** quit the app, delete `shopos-demo.sqlite` and its `-wal` and
  `-shm` files, run `pnpm dev:demo` again. If seeding ever fails half way, do
  the same.
- Bills are dated back from the **first** start: the oldest about 9 days
  before, the newest 2 hours before.
- Code: `apps/desktop/src/main/app/demoData/`.

## What is in the shop

| Area     | Records                                                              |
| -------- | -------------------------------------------------------------------- |
| Items    | 36 active, 1 inactive (Tube Light 40W)                               |
| Paint    | Apex Exterior Emulsion: White 1/4 L, Pastel 1/4 L, Deep 4 L          |
| Colorant | Blue, Red, Yellow, Black (ml)                                        |
| Families | PVC Pipe 3 m (3 sizes), House Wire (4; metre or 90 m roll)           |
| Codes    | LED Bulb 9W `8901234500035`; shared code `8901234500042`             |
| Names    | "nal" (bib tap), "keel" (wire nails), "पुट्टी" (wall putty)          |
| Shades   | Formula: Sky Blue (Sharma), Peach (Gupta), Mint Green (Verma); Machine library: Asian Paints `7241` Magnolia Mist, `8812` Ivory Dew |
| Charges  | ₹15 on a 1 L can, ₹40 on a 4 L can (formula flow)                    |
| Draft    | Verma: 4 LED Bulb 9W + 3 Teflon Tape = ₹441.00, not saved            |

| Bill (`C1/26-27/…`) | Customer         | Total     | Shows                                 |
| ------------------- | ---------------- | --------- | ------------------------------------- |
| 000001              | Ramesh           | ₹1,870.00 | plain cash bill                       |
| 000002              | (none)           | ₹944.00   | UPI                                   |
| 000003              | (none)           | ₹518.00   | kg items, round-off                   |
| 000004              | Sharma           | ₹2,120.00 | formula-tinted can, discount          |
| 000005              | Walk-in          | ₹840.00   | **cancelled**                         |
| 000006              | Khan Electricals | ₹4,860.00 | wire by the roll                      |
| 000007              | (none)           | ₹60.00    | stock went below zero                 |
| 000008              | Gupta            | ₹1,610.00 | formula-tinted cans, pipe             |
| 000009              | Patel            | ₹1,930.00 | machine-tinted can (`7241`) + Tint only (`8812`) |

## The walk

Screens: `Ctrl/Cmd` + `1` Items, `2` New bill, `3` Settings, `4` Bills,
`5` Tinting (W2). `Ctrl/Cmd+B`, or the arrows at the foot of the menu, fold
the menu to a rail of symbols (hover one for its name) and back; quit and
start again, and it opens as you left it (spec 019). Follow the order below: later steps rely on earlier ones, and
the merge in step 4 removes the shared barcode of step 2.

### 1. Recover the unsaved bill (W1, W11)

The app opens on **New bill** with "Unsaved bill found".

1. Press **Continue bill**: Verma's 2 lines come back, total ₹441.00.
2. Change a quantity (W9). The draft saves itself (W10).
3. Go to Items (`Ctrl/Cmd+1`), come back (`Ctrl/Cmd+2`): the dialog offers the
   bill again.
4. Continue, then **Clear bill** for the next step.

### 2. Make bills (W8, W9, W12 to W15, W28 to W32, W35, W36)

| Try             | Type or do                                       | Expect                                   |
| --------------- | ------------------------------------------------ | ---------------------------------------- |
| Search by name  | `led`, Enter                                     | LED Bulb 9W on the bill                  |
| Search by alias | `nal`                                            | Bib Tap Brass 15mm                       |
| Barcode         | `8901234500035`, Enter                           | LED Bulb 9W added at once                |
| Shared barcode  | `8901234500042`, Enter                           | chooser with the two Anchor switches     |
| Size grid       | `pvc`, choose the family row                     | pick 1/2, 3/4 or 1 inch                  |
| Sell by roll    | `wire`, House Wire, 1.5 sq mm Red; unit **roll** | 1 roll = 90 m                            |
| Machine-tinted  | `apex`, family row → **Apex Pastel 4 L** → **Tinted can**, `7241` | pre-fills ₹1,750.00 from Patel's bill; edit or add |
| Add shade       | in Tint desk, **+ Add shade**, brand + code      | shade saved and auto-selected on the bill |
| Tint only       | header **Tint only** button, pick `8812`, ₹180   | billed on hidden `Tinting` charge item (no stock movement) |
| Mix by formula  | `apex`, family row → **Apex Pastel 4 L** → **Mix by formula**, Sky Blue | ₹1,650 + tint ₹40 = ₹1,690 (spec 002 flow) |
| Same as before  | customer name `Sharma`                           | "Same as last time" offers Sky Blue      |
| Custom shade    | in **Mix by formula**, **Custom shade**          | name, customer or site, ml per colorant  |
| Negative stock  | add Putty Knife and save                         | saved, with a "below zero" warning       |

Then add a line discount, a bill discount, choose UPI or Unpaid, and save with
`Ctrl/Cmd+S`. The first bill you save is `C1/26-27/000010`. On the saved bill
try **Print**, **Save PDF** and **New bill**.

### 3. Past bills (W24)

`Ctrl/Cmd+4`.

1. Search customer `Sharma`, then bill number `000005`, then a date range.
2. Open 000005: it says cancelled and why; it has no cancel button.
3. Open 000004: the tinted line lists its colorants and says
   "Non-returnable (tinted)".
4. Open 000002, **Cancel bill**, give a reason. The stock comes back, the bill
   stays in the list and its number is not used again.

### 4. Items and stock (W3 to W7, W26, W27, W31 to W34, W40 to W44)

`Ctrl/Cmd+1`.

| Try              | Do                                                  | Expect                                      |
| ---------------- | --------------------------------------------------- | ------------------------------------------- |
| Needs correction | the **Needs correction** tile                       | Putty Knife, at -1; the side menu agrees    |
| Inactive         | the **Inactive** tile                               | Tube Light 40W; **⋯** → **Reactivate**      |
| Add item         | **Add item**: `Hose Clamp`, pcs, ₹25, opening 50    | appears in the list                         |
| Duplicate name   | **Add item** named `Primer 1L`                      | refused; the existing item is shown         |
| Edit             | **⋯** → **Edit** on Teflon Tape, ₹18                | new bills use ₹18; old bills keep ₹15       |
| Adjust stock     | Putty Knife, **Set stock to** 20, note              | warning clears                              |
| History          | **⋯** → **History** on LED Bulb 9W                  | opening, receipt, sales                     |
| Names and codes  | **⋯** → **Names and codes** on Padlock 50mm         | New bill finds it                           |
| Units            | **⋯** → **Units** on a House Wire variant           | roll = 90 m                                 |
| By family        | the list as it opens                                | PVC Pipe is one row: "Family · … · items"   |
| Open a family    | **▸** on PVC Pipe                                   | its grid; "None" where no item was made     |
| Cell actions     | click a cell; right-click → **History**             | Edit, then History of that item             |
| After a save     | right-click a cell → **Adjust stock**, add 5, Save  | PVC Pipe still open, the cell shows +5      |
| Flat list        | **Flat list** next to the search; restart the app   | one row per item; still Flat list           |
| Edit family      | **Edit family** on Apex: a price, untick one, `10 L` | footer counts it; **Save changes**; grid shows 10 L |
| Discard question | in Edit family change a price, press **Esc**        | asks "Discard your changes to …?"           |
| Add variants     | right-click a PVC Pipe cell → **Add variants**      | add a new size                              |
| New family       | **More** → **New family**                           | axes, preview, opening stock                |
| Data issues      | **More** → **Data issues**                          | one open "Shared barcode"                   |
| Merge            | **⋯** → **Merge** on `Anchor switch 6 A`, keep 6A   | stock moves to the item you keep            |
| Reverse a merge  | **More** → **Merge log**, **Reverse**, reason       | both items back (allowed for 30 days)       |
| Labels           | **More** → **Labels**: add items, **Export PDF**    | a label sheet                               |

### 5. Import a file (W38)

On Items, **More** → **Import**, kind **Items**, and choose a `.csv` with this text:

```
Family,Unit,Price,Opening stock,Category
Hacksaw Blade,pcs,45,100,Hardware
Door Stopper,pcs,80,40,Hardware
LED Bulb 9W,pcs,99,10,Electrical
Curtain Rod 6 ft,pcs,,5,Hardware
```

Expect 3 rows ready, of which 1 (LED Bulb) is already in the shop (shown as
**Skipped** with a disabled tick box) and 1 error (row 5, no price). Untick a
row or use **Select all** / **Clear all** in the preview table (spec 020), tick
**Leave out the rows with errors**, and click **Save N selected**: only the
ticked rows are added.

### 6. Tinting (W37)

`Ctrl/Cmd+5`.

1. **Shades**: filter by brand (`Asian Paints`), check the **Last price** column
   (`₹1,750.00` on `7241`, `₹180.00` on `8812`), and add a shade inline with
   **Add shade**. Then switch the brand filter back to **All brands**, search
   `Peach` (a brandless custom shade), and open **Versions** to see its formula.
2. **Tint charges (formula flow)**: change ₹40 to ₹50 and save. The next 4 L
   formula-tinted can costs more; saved bills do not change.

### 7. Settings, backup, restore (W16 to W23)

`Ctrl/Cmd+3`.

1. Fill in the shop name, address and phone, save, reprint a bill (W16).
2. Switch **Theme**: System, Light, Dark (W23).
3. **Choose folder**, then **Back up now** (W17, W18).
4. Make one more bill, then **Restore from file** with that backup (W20). Type
   the last bill number when asked, so no number is used twice.

## Not covered by the demo data

| Flow                                    | How to see it                                    |
| --------------------------------------- | ------------------------------------------------ |
| Automatic backup, backup on quit (W19)  | wait 15 minutes, or quit with a folder chosen    |
| Damaged database at start-up (W21)      | read W21; covered by `startApp.test.ts`          |
| Clock and time-zone warnings (W22)      | set the computer to another time zone            |
| Page tries to leave or open a window    | no screen does this; see W25                     |
| Importing a shade file (W39)            | needs your own shade file                        |

## Disposable PIN tests on macOS

Run `SHOPOS_TEST_PINS=1 pnpm dev` to open an isolated shop in
`~/Library/Application Support/@shopos/desktop/test-pins/shopos-test-pins.sqlite`.
Backup and restore are disabled in this mode. Use invented PINs only. Anyone with a copy of this file can read
every test PIN. After first setup, run the following query in this file.

```sql
SELECT name, pin_hash AS test_pin FROM app_user;
```

Quit and run `pnpm dev` to return to your regular development shop. The test file
remains readable. This switch has no effect in demo or packaged builds.
