import { DEMO_TINT_CHARGES } from "./constants";
import { idOf } from "./idOf";
import type { DemoFormulaIds, DemoItemIds, DemoMachineShadeIds, IDemoServices } from "./types";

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

const DEMO_MACHINE_SHADES = [
  { code: "7241", name: "Magnolia Mist" },
  { code: "8812", name: "Ivory Dew" },
] as const;

export interface IDemoTintIds {
  formulaIds: DemoFormulaIds;
  machineShadeIds: DemoMachineShadeIds;
}

/** Tint charges, custom formula shades, and machine-tinted library shades (spec 002 + spec 020). */
export function seedDemoTints(services: IDemoServices, itemIds: DemoItemIds): IDemoTintIds {
  services.tints.saveCharges({ rules: [...DEMO_TINT_CHARGES] });
  const formulaIds = new Map(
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
  const asianPaints = services.catalogue
    .listBrands()
    .brands.find((brand) => brand.name === "Asian Paints");
  const machineShadeIds = new Map(
    asianPaints
      ? DEMO_MACHINE_SHADES.map(({ code, name }) => {
          const { shade } = services.tints.addShade({ brandId: asianPaints.id, code, name });
          return [shade.code, shade.id] as const;
        })
      : [],
  );
  return { formulaIds, machineShadeIds };
}
