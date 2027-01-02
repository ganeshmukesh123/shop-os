import { z } from "zod";
import type { PriceGuardStatus } from "../pricing/priceGuards";
import type { PriceSource } from "../pricing/resolveUnitPrice";

const nonNegPaise = z.number().int().safe().min(0);
const qtyMilli = z.number().int().safe().positive();

export const billsPriceLineInput = z
  .object({
    itemId: z.string().min(1),
    quantityMilli: qtyMilli,
    enteredUom: z.string().trim().min(1).max(20).optional(),
    ratePaise: nonNegPaise.optional(),
    isManualPrice: z.boolean().default(false),
    batchId: z.string().min(1).max(80).nullable().optional(),
  })
  .strict();

export const billsPriceInput = z
  .object({
    partyId: z.string().min(1).max(80).nullable().optional(),
    tierCode: z.string().trim().min(1).max(40).nullable().optional(),
    lines: z.array(billsPriceLineInput).max(200),
  })
  .strict();
export type BillsPriceInput = z.infer<typeof billsPriceInput>;

export interface IPricedBatch {
  id: string;
  batchCode: string | null;
  mrpPaise: number;
  mrpPackQtyMilli: number;
  mrpCapPaise: number;
  landedCostPaise: number | null;
  receivedAt: number;
}

export interface IPricedBillLine {
  itemId: string;
  unitPricePaise: number;
  priceSource: PriceSource;
  mrpCapPaise: number | null;
  costPaise: number | null;
  guard: PriceGuardStatus;
  selectedBatchId: string | null;
  batches: IPricedBatch[];
}

export interface IBillsPriceResult {
  tierCode: string;
  lines: IPricedBillLine[];
}

export const heldHoldInput = z
  .object({
    label: z.string().trim().max(40).nullable().optional(),
    payload: z.unknown(),
  })
  .strict();
export type HeldHoldInput = z.infer<typeof heldHoldInput>;

export const heldRecallInput = z
  .object({
    id: z.string().min(1).max(80),
  })
  .strict();
export type HeldRecallInput = z.infer<typeof heldRecallInput>;

export interface IHeldBill {
  id: string;
  counterCode: string;
  label: string | null;
  payload: unknown;
  heldAt: number;
}

export interface IAdvancedBillingCommands {
  "bills.price": [BillsPriceInput, IBillsPriceResult];
  "held.hold": [HeldHoldInput, { held: IHeldBill; count: number }];
  "held.list": [Record<string, never>, { held: IHeldBill[] }];
  "held.recall": [HeldRecallInput, { payload: unknown }];
}

export const ADVANCED_BILLING_COMMAND_NAMES = [
  "bills.price",
  "held.hold",
  "held.list",
  "held.recall",
] as const satisfies readonly (keyof IAdvancedBillingCommands)[];
