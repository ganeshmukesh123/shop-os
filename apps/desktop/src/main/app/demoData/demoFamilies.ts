import type { FamiliesCreateInput, NewVariantInput } from "@shopos/core";

type FamilyIds = { categoryId: string; brandId: string };
type VariantInput = FamiliesCreateInput["variants"][number];

/** Fields a paint, base paint or colorant must carry (petroleum class, declared quantity). */
const PAINT_FIELDS = {
  petroleumClass: "B",
  tradeLabel: null,
  warrantyMonths: null,
  isSerialTracked: false,
} as const;

const PLAIN_FIELDS = { sealedPackOnly: false, isSerialTracked: false } as const;

const baseCan = (baseType: string, litres: number, sellingPricePaise: number): NewVariantInput => ({
  ...PAINT_FIELDS,
  displayName: `Apex ${baseType} ${litres} L`,
  axes: { base_type: baseType, pack_size: `${litres} L` },
  baseUom: "pcs",
  allowDecimal: false,
  sealedPackOnly: true,
  sellingPricePaise,
  openingQtyMilli: 12_000,
  declaredQtyMilli: litres * 1_000,
  declaredUom: "litre",
});

/** Base cans the tint desk mixes into: White, Pastel and Deep, 1 L at ₹450 and 4 L at ₹1,700. */
export const apexBaseFamily = (ids: FamilyIds): FamiliesCreateInput => ({
  family: {
    name: "Apex Exterior Emulsion",
    kind: "base_paint",
    ...ids,
    spec: {},
    axisKeys: ["base_type", "pack_size"],
  },
  variants: [
    baseCan("White", 1, 45_000),
    baseCan("White", 4, 170_000),
    baseCan("Pastel", 1, 43_000),
    baseCan("Pastel", 4, 165_000),
    baseCan("Deep", 4, 160_000),
  ],
});

/** A colorant sold by the ml at ₹3.00, one litre in stock. */
export const colorantFamily = (colourName: string, ids: FamilyIds): FamiliesCreateInput => ({
  family: { name: `Colorant ${colourName}`, kind: "colorant", ...ids, spec: {}, axisKeys: [] },
  variants: [
    {
      ...PAINT_FIELDS,
      displayName: `Colorant ${colourName}`,
      axes: {},
      baseUom: "ml",
      allowDecimal: true,
      sealedPackOnly: false,
      sellingPricePaise: 300,
      openingQtyMilli: 1_000_000,
      declaredQtyMilli: 1_000_000,
      declaredUom: "ml",
    },
  ],
});

const pipe = (size: string, sellingPricePaise: number): VariantInput => ({
  ...PLAIN_FIELDS,
  displayName: `PVC Pipe ${size} 3 m`,
  axes: { size },
  baseUom: "pcs",
  allowDecimal: false,
  sellingPricePaise,
  openingQtyMilli: 30_000,
});

export const pvcPipeFamily = (ids: FamilyIds): FamiliesCreateInput => ({
  family: { name: "PVC Pipe 3 m", kind: "general", ...ids, spec: {}, axisKeys: ["size"] },
  variants: [pipe("1/2 inch", 18_000), pipe("3/4 inch", 24_000), pipe("1 inch", 32_000)],
});

const wire = (gauge: string, colour: string, pricePerMetrePaise: number): VariantInput => ({
  ...PLAIN_FIELDS,
  displayName: `Wire ${gauge} ${colour}`,
  axes: { gauge, colour },
  baseUom: "metre",
  allowDecimal: true,
  sellingPricePaise: pricePerMetrePaise,
  // Three 90 m rolls
  openingQtyMilli: 270_000,
});

/** Sold by the metre or by the 90 m roll (unit conversions are added after). */
export const wireFamily = (ids: FamilyIds): FamiliesCreateInput => ({
  family: {
    name: "House Wire",
    kind: "general",
    ...ids,
    spec: {},
    axisKeys: ["gauge", "colour"],
  },
  variants: [
    wire("1.0 sq mm", "Red", 1_800),
    wire("1.0 sq mm", "Black", 1_800),
    wire("1.5 sq mm", "Red", 2_400),
    wire("1.5 sq mm", "Black", 2_400),
  ],
});

export const COLORANT_NAMES = ["Blue", "Red", "Yellow", "Black"] as const;
