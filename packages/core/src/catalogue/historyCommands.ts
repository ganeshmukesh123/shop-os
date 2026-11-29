import { z } from "zod";

/** items.history and tint.formulas.list (spec 002 T095, OD-7): read-only. */
export const itemsHistoryInput = z.object({ variantId: z.string().min(1) });
export type ItemsHistoryInput = z.infer<typeof itemsHistoryInput>;

export const ITEM_HISTORY_KINDS = [
  "opening",
  "bill",
  "bill_cancel",
  "adjustment",
  "merge",
  "merge_reverse",
] as const;
export type ItemHistoryKind = (typeof ITEM_HISTORY_KINDS)[number];

/** One thing that changed an item's stock, newest first in the history. */
export interface IItemHistoryEvent {
  /** Epoch milliseconds */
  at: number;
  kind: ItemHistoryKind;
  /** Signed: a sale is negative, a cancel or delivery positive */
  qtyMilli: number;
  billNo: string | null;
  note: string | null;
  /** The variant the movement is on: a merged one's own rows count under its survivor */
  variantId: string;
}

export const tintFormulasListInput = z.object({ shadeId: z.string().min(1) });
export type TintFormulasListInput = z.infer<typeof tintFormulasListInput>;

/** One formula version of a shade on one base can. */
export interface ITintFormulaVersion {
  id: string;
  baseVariantId: string;
  baseName: string;
  version: number;
  lines: { colorantVariantId: string; name: string; qtyMilli: number }[];
  createdAt: number;
}
