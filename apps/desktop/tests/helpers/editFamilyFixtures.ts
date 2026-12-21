import { buildAxisSignature, type IFamilyDetail, type IVariant } from "@shopos/core";
import { buildVariant } from "./variantFixtures";

/** One Apex Exterior Emulsion pack: APX1 4 L at ₹1,420.00 with 10 pcs, unless overridden. */
export function apexPack(base: string, overrides: Partial<IVariant> = {}): IVariant {
  const axes = overrides.axes ?? { base_type: base, pack_size: "4 L" };
  return buildVariant({
    id: `apex-${base.toLowerCase()}-4l`,
    familyId: "family-apex",
    displayName: `${base} 4 L`,
    axes,
    axisSignature: buildAxisSignature(axes),
    sellingPricePaise: 142_000,
    stockMilli: 10_000,
    ...overrides,
  });
}

/** Apex Exterior Emulsion with APX1 and APX2 in 4 L (spec 021 US4). */
export function apexDetail(
  variants: IVariant[] = [apexPack("APX1"), apexPack("APX2")],
): IFamilyDetail {
  return {
    family: {
      id: "family-apex",
      name: "Apex Exterior Emulsion",
      kind: "paint",
      categoryId: null,
      brandId: null,
      spec: {},
      axisKeys: ["base_type", "pack_size"],
    },
    variants,
    conversions: [],
    barcodes: [],
    searchNames: [],
  };
}

/** The 10 L combinations families.previewVariants would list for APX1 and APX2. */
export const tenLitreCombinations = (bases: readonly string[] = ["APX1", "APX2"]) =>
  bases.map((base) => {
    const axes = { base_type: base, pack_size: "10 L" };
    return {
      axes,
      axisSignature: buildAxisSignature(axes),
      displayName: `${base} 10 L`,
    };
  });
