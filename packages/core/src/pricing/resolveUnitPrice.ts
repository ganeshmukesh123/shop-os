import { assertPaise, type Paise } from "../money";

export type PriceSource = "party" | "tier" | "retail" | "manual";

export interface IResolveUnitPriceInput {
  retailPricePaise: Paise;
  tierPricePaise?: Paise | null;
  partyPricePaise?: Paise | null;
  manualPricePaise?: Paise | null;
  isManualPrice?: boolean;
}

export interface IResolvedUnitPrice {
  unitPricePaise: Paise;
  priceSource: PriceSource;
}

/**
 * Price resolution order (spec 003 D2):
 * 1. Manual override (kept across tier changes when isManualPrice is true)
 * 2. Party-specific price (004 party_price)
 * 3. Tier price (002 item_price)
 * 4. Variant Retail price
 */
export function resolveUnitPrice(input: IResolveUnitPriceInput): IResolvedUnitPrice {
  if (
    input.isManualPrice &&
    input.manualPricePaise !== undefined &&
    input.manualPricePaise !== null
  ) {
    return {
      unitPricePaise: assertPaise(input.manualPricePaise, "manual unit price"),
      priceSource: "manual",
    };
  }
  if (input.partyPricePaise !== undefined && input.partyPricePaise !== null) {
    return {
      unitPricePaise: assertPaise(input.partyPricePaise, "party unit price"),
      priceSource: "party",
    };
  }
  if (input.tierPricePaise !== undefined && input.tierPricePaise !== null) {
    return {
      unitPricePaise: assertPaise(input.tierPricePaise, "tier unit price"),
      priceSource: "tier",
    };
  }
  return {
    unitPricePaise: assertPaise(input.retailPricePaise, "retail unit price"),
    priceSource: "retail",
  };
}
