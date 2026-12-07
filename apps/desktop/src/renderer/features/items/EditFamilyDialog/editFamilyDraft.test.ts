import {
  apexDetail,
  apexPack,
  tenLitreCombinations,
} from "../../../../../tests/helpers/editFamilyFixtures";
import {
  buildSaveEditInput,
  formFromDetail,
  isFormChanged,
  lockReasonOf,
  previewValuesOf,
  readForm,
  summaryOf,
} from "./editFamilyDraft";
import {
  setItem,
  setNewRow,
  setNewValues,
  withCombinations,
  withCurrentStock,
} from "./editFamilyUpdates";

/** Spec 021 T046: the Edit family form's draft, without React. */
const detail = apexDetail();
const apx1 = "apex-apx1-4l";
const apx2 = "apex-apx2-4l";

describe("editFamilyDraft (spec 021 US4)", () => {
  it("starts from the family as saved, with no change", () => {
    const form = formFromDetail(detail);

    expect(form.name).toBe("Apex Exterior Emulsion");
    expect(form.items[0]).toMatchObject({ variantId: apx1, priceText: "1420.00", isActive: true });
    expect(isFormChanged(formFromDetail(detail), form)).toBe(false);
    expect(summaryOf(form, detail).hasChanges).toBe(false);
  });

  it("counts a price, an unticked item and new items for the footer", () => {
    const priced = setItem(formFromDetail(detail), apx1, { priceText: "1,450" });
    const unticked = setItem(priced, apx2, { isActive: false });
    const form = withCombinations(unticked, tenLitreCombinations(), detail);

    expect(summaryOf(form, detail)).toMatchObject({
      pricesChanged: 1,
      deactivated: 1,
      newItems: 2,
    });
    expect(isFormChanged(formFromDetail(detail), form)).toBe(true);
  });

  it("treats a price typed back to what was saved as no change", () => {
    const changed = setItem(formFromDetail(detail), apx1, { priceText: "1500" });
    const typedBack = setItem(changed, apx1, { priceText: "1420" });

    expect(summaryOf(typedBack, detail).hasChanges).toBe(false);
  });

  it("names the row and field of a mistyped price, HSN or opening stock", () => {
    const badPrice = setItem(formFromDetail(detail), apx1, { priceText: "abc", hsnText: "12" });
    const withRows = withCombinations(badPrice, tenLitreCombinations(["APX1"]), detail);
    const form = setNewRow(withRows, "base_type=APX1|pack_size=10 L", { openingText: "2.5" });

    expect(readForm(form, detail).problems).toEqual([
      { rowKey: apx1, field: "pricePaise", message: "Enter a price in rupees, like 345.00" },
      { rowKey: apx1, field: "hsnCode", message: "HSN is 4, 6 or 8 digits" },
      {
        rowKey: "base_type=APX1|pack_size=10 L",
        field: "pricePaise",
        message: "Enter a price in rupees, like 345.00",
      },
      {
        rowKey: "base_type=APX1|pack_size=10 L",
        field: "openingQtyMilli",
        message: "Enter the opening stock as a number this unit allows",
      },
    ]);
  });

  it("builds the families.saveEdit input from only what changed", () => {
    const renamed = { ...formFromDetail(detail), name: "Apex Ultima" };
    const priced = setItem(renamed, apx1, { priceText: "1450" });
    const unticked = setItem(priced, apx2, { isActive: false });
    const withRows = withCombinations(unticked, tenLitreCombinations(["APX1"]), detail);
    const form = setNewRow(withRows, "base_type=APX1|pack_size=10 L", {
      priceText: "3400",
      openingText: "2",
    });

    expect(buildSaveEditInput(detail, readForm(form, detail).draft)).toEqual({
      familyId: "family-apex",
      family: { name: "Apex Ultima" },
      itemChanges: [
        { variantId: apx1, pricePaise: 145_000 },
        { variantId: apx2, isActive: false },
      ],
      newValues: { pack_size: ["10 L"] },
      newItems: [
        {
          axes: { base_type: "APX1", pack_size: "10 L" },
          pricePaise: 340_000,
          openingQtyMilli: 2_000,
          hsnCode: null,
        },
      ],
    });
  });

  it("sends a cleared HSN as null and a reactivated item as active", () => {
    const inactiveDetail = apexDetail([apexPack("APX1", { hsnCode: "3209", isActive: false })]);
    const cleared = setItem(formFromDetail(inactiveDetail), apx1, { hsnText: " " });
    const form = setItem(cleared, apx1, { isActive: true });

    expect(
      buildSaveEditInput(inactiveDetail, readForm(form, inactiveDetail).draft).itemChanges,
    ).toEqual([{ variantId: apx1, hsnCode: null, isActive: true }]);
  });

  it("asks for every value, old and new, when showing combinations", () => {
    const form = setNewValues(formFromDetail(detail), "pack_size", "10 L, 20 L");

    expect(previewValuesOf(form, detail)).toEqual({
      base_type: ["APX1", "APX2"],
      pack_size: ["4 L", "10 L", "20 L"],
    });
  });

  it("keeps a new row's typed price when the combinations are shown again", () => {
    const shown = withCombinations(formFromDetail(detail), tenLitreCombinations(), detail);
    const priced = setNewRow(shown, "base_type=APX1|pack_size=10 L", { priceText: "3400" });

    const again = withCombinations(priced, tenLitreCombinations(), detail);

    expect(again.newRows.map((row) => row.priceText)).toEqual(["3400", ""]);
  });

  it("lists only the combinations the family does not have", () => {
    const savedFourLitre = {
      axes: { base_type: "APX1", pack_size: "4 L" },
      axisSignature: "base_type=APX1|pack_size=4 L",
      displayName: "APX1 4 L",
    };
    const withFour = [...tenLitreCombinations(["APX1"]), savedFourLitre];

    expect(withCombinations(formFromDetail(detail), withFour, detail).newRows).toHaveLength(1);
  });

  it("takes the current stock after a reload and keeps what was typed", () => {
    const priced = setItem(formFromDetail(detail), apx1, { priceText: "1450" });
    const reloaded = apexDetail([apexPack("APX1", { stockMilli: 7_000 }), apexPack("APX2")]);

    const form = withCurrentStock(priced, reloaded);

    expect(form.items[0]).toMatchObject({ priceText: "1450", stockMilli: 7_000 });
  });

  it("says why kind and unit are locked: stock in use, or set when made", () => {
    const empty = apexDetail([
      apexPack("APX1", { stockMilli: 0 }),
      apexPack("APX2", { stockMilli: 0 }),
    ]);

    expect(lockReasonOf(detail)).toBe("Items already have stock and bills in pcs.");
    expect(lockReasonOf(empty)).toBe("Set when the family was made.");
  });
});
