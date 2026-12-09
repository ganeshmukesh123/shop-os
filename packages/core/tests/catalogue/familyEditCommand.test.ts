import { describe, expect, it } from "vitest";
import { familiesSaveEditInput } from "../../src/catalogue/familyEditCommand";
import { COMMAND_NAMES } from "../../src/commands";

/** Spec 021 T038 (data-model FamilyEditInput): what families.saveEdit accepts. */
const APEX_EDIT = {
  familyId: "family-apex",
  family: { name: "  Apex Ultima " },
  itemChanges: [
    { variantId: "apx1-4", pricePaise: 36_000 },
    { variantId: "apx99-4", isActive: false },
  ],
  newValues: { pack_size: [" 10 L "] },
  newItems: [
    { axes: { base_type: "APX1", pack_size: "10 L" }, pricePaise: 145_000, openingQtyMilli: 2_000 },
  ],
};

const issuePaths = (input: unknown) => {
  const parsed = familiesSaveEditInput.safeParse(input);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path.join("."));
};

describe("familiesSaveEditInput", () => {
  it("accepts the design's edit, trimming the name and the new values", () => {
    const parsed = familiesSaveEditInput.parse(APEX_EDIT);

    expect(parsed.family.name).toBe("Apex Ultima");
    expect(parsed.newValues).toEqual({ pack_size: ["10 L"] });
  });

  it("fills an edit that changes nothing with empty parts", () => {
    expect(familiesSaveEditInput.parse({ familyId: "family-apex" })).toEqual({
      familyId: "family-apex",
      family: {},
      itemChanges: [],
      newValues: {},
      newItems: [],
    });
  });

  it("refuses a new item without a price, naming its row's field", () => {
    const newItems = [
      ...APEX_EDIT.newItems,
      APEX_EDIT.newItems[0],
      { axes: { pack_size: "20 L" } },
    ];

    expect(issuePaths({ ...APEX_EDIT, newItems })).toEqual(["newItems.2.pricePaise"]);
  });

  it("refuses a price in part paise, a negative opening stock and a long name", () => {
    expect(
      issuePaths({
        ...APEX_EDIT,
        family: { name: "A".repeat(121) },
        itemChanges: [{ variantId: "apx1-4", pricePaise: 360.5 }],
        newItems: [{ axes: {}, pricePaise: 100, openingQtyMilli: -1 }],
      }),
    ).toEqual(["family.name", "itemChanges.0.pricePaise", "newItems.0.openingQtyMilli"]);
  });

  it("refuses a kind or a unit, which Edit family never changes (research D5)", () => {
    expect(issuePaths({ ...APEX_EDIT, family: { kind: "base_paint" } })).toEqual(["family"]);
    expect(
      issuePaths({ ...APEX_EDIT, newItems: [{ ...APEX_EDIT.newItems[0], baseUom: "litre" }] }),
    ).toEqual(["newItems.0"]);
  });

  it("refuses an empty new value and an HSN that is not 4, 6 or 8 digits", () => {
    expect(
      issuePaths({
        ...APEX_EDIT,
        newValues: { pack_size: ["  "] },
        itemChanges: [{ variantId: "apx1-4", hsnCode: "32" }],
      }),
    ).toEqual(["itemChanges.0.hsnCode", "newValues.pack_size.0"]);
  });

  it("is a command of the contract", () => {
    expect(COMMAND_NAMES).toContain("families.saveEdit");
  });
});
