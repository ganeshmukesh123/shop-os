import type { IVariant } from "@shopos/core";

/** A PVC Pipe 1 in variant of family-pipe; override what a test needs (spec 002). */
export function buildVariant(overrides: Partial<IVariant> = {}): IVariant {
  return {
    id: "pipe-1in",
    familyId: "family-pipe",
    itemCode: "IT-000001",
    displayName: "1 in",
    axes: { size: "1 in" },
    axisSignature: "size=1 in",
    baseUom: "pcs",
    allowDecimal: false,
    sellingPricePaise: 12_000,
    purchasePricePaise: null,
    hsnCode: null,
    reorderLevelMilli: null,
    stockMilli: 0,
    isActive: true,
    locationTag: null,
    petroleumClass: null,
    declaredQtyMilli: null,
    declaredUom: null,
    tradeLabel: null,
    sealedPackOnly: false,
    warrantyMonths: null,
    isSerialTracked: false,
    mergedIntoId: null,
    ...overrides,
  };
}
