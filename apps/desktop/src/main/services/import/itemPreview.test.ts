import type { IImportFamily } from "@shopos/core";
import { familyClashOf } from "./itemPreview";

const turpentine = (brandName: string | null): IImportFamily => ({
  name: "Turpentine",
  kind: "general",
  brandName,
  categoryName: null,
  axisKeys: [],
  rowNumbers: [2],
  variants: [],
});

describe("familyClashOf (FR-ITM-008, research D10)", () => {
  it("lets a family join the shop's family of the same name, brand in any case, and kind", () => {
    const shopFamily = {
      familyId: "family-1",
      kind: "general" as const,
      brandName: "Asian Paints",
    };

    expect(familyClashOf(turpentine("asian paints"), shopFamily)).toBeUndefined();
    expect(familyClashOf(turpentine("Asian Paints"), undefined)).toBeUndefined();
  });

  it("names the shop family's missing brand when the file gives one", () => {
    const shopFamily = { familyId: "family-1", kind: "general" as const, brandName: null };

    expect(familyClashOf(turpentine("Asian Paints"), shopFamily)).toEqual({
      column: "Brand",
      message: "The shop's Turpentine has no brand. Give this family another name",
    });
  });
});
