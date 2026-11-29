import type { IVariantCombinationPreview } from "@shopos/core";
import { buildVariant } from "../../../../../tests/helpers/variantFixtures";
import { uiText } from "../../../shared/text/strings";
import type { IPreviewRow } from "../FamilyForm/useFamilyForm";
import { buildAddVariantsInput, existingValuesText, newCombinations } from "./addVariantsDraft";

/** Spec 002 T099: what the Add variants screen shows and sends. */

const combination = (size: string): IVariantCombinationPreview => ({
  axes: { size },
  axisSignature: `size=${size}`,
  displayName: size,
});

const row = (size: string, priceText: string): IPreviewRow => ({
  ...combination(size),
  isChosen: true,
  priceText,
  openingText: "",
  hsnText: "",
});

describe("addVariantsDraft (spec 002 T099)", () => {
  const existing = [
    buildVariant({ axes: { size: "0.5 in" }, axisSignature: "size=0.5 in" }),
    buildVariant(),
  ];

  it("prefills each attribute with the values the family has, once each", () => {
    expect(existingValuesText(["size"], [...existing, buildVariant()])).toEqual({
      size: "0.5 in, 1 in",
    });
  });

  it("keeps only the combinations the family does not have", () => {
    const shown = newCombinations(
      [combination("0.5 in"), combination("1 in"), combination("2 in")],
      existing,
    );

    expect(shown.map(({ displayName }) => displayName)).toEqual(["2 in"]);
  });

  it("copies the unit and paint fields of the family's first variant to each new one", () => {
    const paintCan = buildVariant({
      baseUom: "pcs",
      petroleumClass: "B",
      declaredQtyMilli: 4_000,
      declaredUom: "litre",
      sealedPackOnly: true,
    });

    const draft = buildAddVariantsInput("family-paint", [paintCan], [row("10 L", "5400")]);

    expect(draft.errors).toEqual([]);
    expect(draft.input).toEqual({
      familyId: "family-paint",
      variants: [
        expect.objectContaining({
          axes: { size: "10 L" },
          baseUom: "pcs",
          allowDecimal: false,
          sellingPricePaise: 540_000,
          openingQtyMilli: 0,
          hsnCode: null,
          petroleumClass: "B",
          declaredQtyMilli: 4_000,
          declaredUom: "litre",
          sealedPackOnly: true,
        }),
      ],
    });
  });

  it("refuses a row with no price, and nothing ticked, in words", () => {
    expect(buildAddVariantsInput("family-pipe", existing, [row("2 in", "")]).errors).toEqual([
      uiText.family.priceInvalid,
    ]);
    expect(buildAddVariantsInput("family-pipe", existing, []).errors).toEqual([
      uiText.family.noneChosen,
    ]);
  });
});
