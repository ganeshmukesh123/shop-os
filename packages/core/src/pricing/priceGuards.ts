import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export type PriceGuardStatus = "ok" | "above_mrp" | "below_cost" | "cost_unknown";

export interface IPriceGuardResult {
  status: PriceGuardStatus;
  mrpCapPaise: Paise | null;
  costPaise: Paise | null;
}

/**
 * Computes MRP cap per base unit (spec 003 D4):
 * `floor(mrp_paise * 1000 / mrp_pack_qty_milli)`.
 * Example: MRP ₹4,500 (450,000 paise) for a 90 m coil (90,000 milli) -> 5,000 paise (₹50.00/m).
 */
export function mrpCapPerBaseUnit(mrpPaise: Paise, mrpPackQtyMilli = 1000): Paise {
  assertPaise(mrpPaise, "MRP");
  if (!Number.isSafeInteger(mrpPackQtyMilli) || mrpPackQtyMilli <= 0) {
    throw new CoreError("INVALID_QUANTITY", "MRP pack quantity must be positive.");
  }
  return assertPaise(Math.floor((mrpPaise * 1000) / mrpPackQtyMilli));
}

/**
 * Evaluates MRP cap (hard block) and below-cost (approval required) guards for a bill line.
 * Priority: `above_mrp` > `below_cost` > `cost_unknown` > `ok`.
 */
export function evaluatePriceGuard(input: {
  unitPricePaise: Paise;
  mrpCapPaise?: Paise | null;
  costPaise?: Paise | null;
}): IPriceGuardResult {
  const unitPricePaise = assertPaise(input.unitPricePaise, "unit price");
  const mrpCapPaise =
    input.mrpCapPaise !== undefined && input.mrpCapPaise !== null
      ? assertPaise(input.mrpCapPaise, "MRP cap")
      : null;
  const costPaise =
    input.costPaise !== undefined && input.costPaise !== null
      ? assertPaise(input.costPaise, "cost price")
      : null;

  if (mrpCapPaise !== null && unitPricePaise > mrpCapPaise) {
    return { status: "above_mrp", mrpCapPaise, costPaise };
  }
  if (costPaise === null) {
    return { status: "cost_unknown", mrpCapPaise, costPaise: null };
  }
  if (unitPricePaise < costPaise) {
    return { status: "below_cost", mrpCapPaise, costPaise };
  }
  return { status: "ok", mrpCapPaise, costPaise };
}
