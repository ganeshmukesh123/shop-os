import {
  familiesSaveEditInput,
  itemsUpdateInput,
  variantsUpdateInput,
  stockAdjustInput,
  mulQtyRate,
} from "@shopos/core";
import { FamilyRepository } from "../repositories/FamilyRepository";

export function editsPrice(store: FamilyRepository, name: string, raw: unknown) {
  const changed = (id: string, selling?: number, cost?: number | null) => {
    const current = store.getVariant(id);
    return (
      (selling !== undefined && selling !== current?.sellingPricePaise) ||
      (cost !== undefined && cost !== current?.purchasePricePaise)
    );
  };
  switch (name) {
    case "items.update": {
      const input = itemsUpdateInput.parse(raw);
      return changed(input.id, input.pricePaise);
    }
    case "variants.update": {
      const input = variantsUpdateInput.parse(raw);
      return changed(input.id, input.sellingPricePaise, input.purchasePricePaise);
    }
    case "families.saveEdit": {
      const input = familiesSaveEditInput.parse(raw);
      return (
        input.newItems.length > 0 ||
        input.itemChanges.some((change) => changed(change.variantId, change.pricePaise))
      );
    }
    default:
      return false;
  }
}

// Value the absolute movement at the stored purchase cost. Unknown cost requires approval.
export function adjustmentValue(store: FamilyRepository, raw: unknown) {
  const input = stockAdjustInput.parse(raw);
  const current = store.getVariant(input.itemId);
  if (current?.purchasePricePaise == null) return undefined;
  const delta =
    input.mode === "set" ? input.quantityMilli - current.stockMilli : input.quantityMilli;
  return mulQtyRate(Math.abs(delta), current.purchasePricePaise);
}
