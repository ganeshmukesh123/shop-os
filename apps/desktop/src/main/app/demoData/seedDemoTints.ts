import { DEMO_TINT_CHARGES } from "./constants";
import { idOf } from "./idOf";
import type { DemoFormulaIds, DemoItemIds, IDemoServices } from "./types";

/** Quantities in thousandths of a ml: 12 ml = 12_000. */
const DEMO_SHADES = [
  {
    shadeName: "Sky Blue",
    customerLabel: "Sharma",
    baseName: "Apex Pastel 4 L",
    colorants: [{ colorantName: "Colorant Blue", qtyMilli: 12_000 }],
  },
  {
    shadeName: "Peach",
    siteLabel: "Gupta house, Sector 9",
    baseName: "Apex Pastel 1 L",
    colorants: [
      { colorantName: "Colorant Red", qtyMilli: 2_500 },
      { colorantName: "Colorant Yellow", qtyMilli: 4_000 },
    ],
  },
  {
    shadeName: "Mint Green",
    customerLabel: "Verma",
    baseName: "Apex White 4 L",
    colorants: [
      { colorantName: "Colorant Blue", qtyMilli: 3_000 },
      { colorantName: "Colorant Yellow", qtyMilli: 6_000 },
    ],
  },
] as const;

/** Tint charges, then one custom shade per customer or site; returns each shade's formula id. */
export function seedDemoTints(services: IDemoServices, itemIds: DemoItemIds): DemoFormulaIds {
  services.tints.saveCharges({ rules: [...DEMO_TINT_CHARGES] });
  return new Map(
    DEMO_SHADES.map(({ baseName, colorants, ...shadeLabels }) => {
      const { formula } = services.tints.saveCustomShade({
        ...shadeLabels,
        baseVariantId: idOf(itemIds, baseName),
        lines: colorants.map((colorant) => ({
          colorantVariantId: idOf(itemIds, colorant.colorantName),
          qtyMilli: colorant.qtyMilli,
        })),
      });
      return [shadeLabels.shadeName, formula.id] as const;
    }),
  );
}
