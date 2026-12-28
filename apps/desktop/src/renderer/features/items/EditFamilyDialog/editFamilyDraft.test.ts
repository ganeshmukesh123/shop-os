import { buildAxisSignature } from "@shopos/core";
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
const apx1TenLitre = buildAxisSignature({ base_type: "APX1", pack_size: "10 L" });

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

  it("treats a price retyped to the same amount as unchanged, but unparsable text as dirty", () => {
    const initial = formFromDetail(detail);
    const typedBack = setItem(setItem(initial, apx1, { priceText: "1500" }), apx1, {
      priceText: "1420",
    });
    const invalid = setItem(initial, apx1, { priceText: "abc" });

    expect(summaryOf(typedBack, detail).hasChanges).toBe(false);
    expect(isFormChanged(initial, typedBack)).toBe(false);
    expect(isFormChanged(initial, invalid)).toBe(true);
  });

  it("validates blank/overlong family names and bad item/new-row fields, refusing to build input", () => {
    const blankName = { ...formFromDetail(detail), name: "   " };
    const badPrice = setItem(blankName, apx1, { priceText: "abc", hsnText: "12" });
    const withRows = withCombinations(badPrice, tenLitreCombinations(["APX1"]), detail);
    const form = setNewRow(withRows, apx1TenLitre, { openingText: "2.5", hsnText: "99" });

    const built = buildSaveEditInput(form, detail);
    expect(built.input).toBeNull();
    expect(built.problems).toEqual([
      { rowKey: "family", field: "name", message: "Enter a name for the family" },
      { rowKey: apx1, field: "pricePaise", message: "Enter a price in rupees, like 345.00" },
      { rowKey: apx1, field: "hsnCode", message: "HSN is 4, 6 or 8 digits" },
      {
        rowKey: apx1TenLitre,
        field: "pricePaise",
        message: "Enter a price in rupees, like 345.00",
      },
      {
        rowKey: apx1TenLitre,
        field: "openingQtyMilli",
        message: "Enter the opening stock as a number this unit allows",
      },
      { rowKey: apx1TenLitre, field: "hsnCode", message: "HSN is 4, 6 or 8 digits" },
    ]);

    const overlong = { ...formFromDetail(detail), name: "A".repeat(121) };
    expect(buildSaveEditInput(overlong, detail)).toEqual({
      input: null,
      problems: [
        {
          rowKey: "family",
          field: "name",
          message: "Use at most 120 characters for the family name",
        },
      ],
    });
  });

  it("builds the families.saveEdit input from only what changed", () => {
    const renamed = { ...formFromDetail(detail), name: "Apex Ultima" };
    const priced = setItem(renamed, apx1, { priceText: "1450" });
    const unticked = setItem(priced, apx2, { isActive: false });
    const withRows = withCombinations(unticked, tenLitreCombinations(["APX1"]), detail);
    const form = setNewRow(withRows, apx1TenLitre, {
      priceText: "3400",
      openingText: "2",
    });

    expect(buildSaveEditInput(form, detail)).toEqual({
      problems: [],
      input: {
        familyId: "family-apex",
        family: { name: "Apex Ultima" },
        itemChanges: [
          { variantId: apx1, pricePaise: 145_000 },
          { variantId: apx2, isActive: false },
        ],
        newItems: [
          {
            axes: { base_type: "APX1", pack_size: "10 L" },
            pricePaise: 340_000,
            openingQtyMilli: 2_000,
            hsnCode: null,
          },
        ],
      },
    });
  });

  it("sends a cleared HSN as null and a reactivated item as active", () => {
    const inactiveDetail = apexDetail([apexPack("APX1", { hsnCode: "3209", isActive: false })]);
    const cleared = setItem(formFromDetail(inactiveDetail), apx1, { hsnText: " " });
    const form = setItem(cleared, apx1, { isActive: true });

    expect(buildSaveEditInput(form, inactiveDetail).input?.itemChanges).toEqual([
      { variantId: apx1, hsnCode: null, isActive: true },
    ]);
  });

  it("asks for every value, old and new, when showing combinations", () => {
    const form = setNewValues(formFromDetail(detail), "pack_size", "10 L, 20 L");

    expect(previewValuesOf(form, detail)).toEqual({
      base_type: ["APX1", "APX2"],
      pack_size: ["4 L", "10 L", "20 L"],
    });
    const empty = apexDetail([]);
    expect(previewValuesOf({ ...formFromDetail(empty), newValuesText: {} }, empty)).toEqual({
      base_type: [],
      pack_size: [],
    });
  });

  it("keeps a new row's typed price when the combinations are shown again", () => {
    const shown = withCombinations(formFromDetail(detail), tenLitreCombinations(), detail);
    const priced = setNewRow(shown, apx1TenLitre, { priceText: "3400" });

    const again = withCombinations(priced, tenLitreCombinations(), detail);

    expect(again.newRows.map((row) => row.priceText)).toEqual(["3400", ""]);
    expect(isFormChanged(formFromDetail(detail), priced)).toBe(true);
  });

  it("lists only the combinations the family does not have", () => {
    const savedAxes = { base_type: "APX1", pack_size: "4 L" };
    const savedFourLitre = {
      axes: savedAxes,
      axisSignature: buildAxisSignature(savedAxes),
      displayName: "APX1 4 L",
    };
    const withFour = [...tenLitreCombinations(["APX1"]), savedFourLitre];

    expect(withCombinations(formFromDetail(detail), withFour, detail).newRows).toHaveLength(1);
  });

  it("takes the current stock after a reload, keeps typed text, and keeps unknown ids intact", () => {
    const priced = setItem(formFromDetail(detail), apx1, { priceText: "1450" });
    const reloaded = apexDetail([apexPack("APX1", { stockMilli: 7_000 })]);

    const form = withCurrentStock(priced, reloaded);

    expect(form.items[0]).toMatchObject({ priceText: "1450", stockMilli: 7_000 });
    expect(form.items[1]).toMatchObject({ variantId: apx2, stockMilli: 10_000 });
  });

  it("says why kind and unit are locked and handles a variantless detail cleanly", () => {
    const zeroStock = apexDetail([
      apexPack("APX1", { stockMilli: 0 }),
      apexPack("APX2", { stockMilli: 0 }),
    ]);
    const variantless = apexDetail([]);

    expect(lockReasonOf(detail)).toBe("Items already have stock and bills in pcs.");
    expect(lockReasonOf(zeroStock)).toBe("Set when the family was made.");
    expect(lockReasonOf(variantless)).toBe("Set when the family was made.");
    expect(readForm(formFromDetail(variantless), variantless).problems).toEqual([]);
  });
});
