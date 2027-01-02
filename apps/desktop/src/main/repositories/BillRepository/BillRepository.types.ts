import type { PaymentMode } from "@shopos/core";

/** What BillingService hands BillRepository to insert one saved bill and its lines. */
export interface INewBill {
  number: string;
  seriesCode: string;
  financialYear: string;
  numberSeriesId: string;
  seq: number;
  /** The UTC instant of the save, epoch milliseconds. */
  billedAt: number;
  /** That instant's calendar date in the shop's time zone, YYYY-MM-DD. */
  businessDate: string;
  partyId?: string | null;
  priceTierId?: string | null;
  placeOfSupplyState?: string | null;
  quotationId?: string | null;
  customerName: string | null;
  clientBillId: string;
  /** The shop's document title when the bill was saved; stored so a reprint is identical. */
  docTitle: string;
  /** The shop's zone when the bill was saved; its date and time are always shown in it. */
  timeZone: string;
  paymentMode: PaymentMode;
  /** Approval id stored on the credit tender when over-limit or overdue (spec 004). */
  creditApprovalId?: string | null;
  linesTotalPaise: number;
  billDiscountPaise: number;
  /** Signed difference to the nearest rupee, 0 when rounding is off. */
  roundOffPaise: number;
  /** The final total: lines total - discount + round-off. */
  grandTotalPaise: number;
  /** Signed-in operator who saved the bill (spec 005 T013/US1). */
  userId?: string | null;
}

export interface INewLine {
  lineNo: number;
  itemId: string;
  itemNameSnapshot: string;
  unitSnapshot: string;
  quantityMilli: number;
  ratePaise: number;
  lineDiscountPaise: number;
  billDiscountSharePaise?: number;
  amountPaise: number;
  batchId?: string | null;
  mrpCapPaise?: number | null;
  isManualPrice?: boolean;
  approvalId?: string | null;
  quotationLineId?: string | null;
  /** Spec 002 T034: the alternate unit typed and the quantity in it; null for the base unit */
  enteredUom?: string | null;
  qtyEnteredMilli?: number | null;
  /** Spec 002 T061: a tinted can's formula, charge and cost; a tinted can cannot be returned */
  tintFormulaId?: string | null;
  tintChargePaise?: number | null;
  costPaise?: number | null;
  isReturnable?: boolean;
  /** Spec 020: machine-tinted shade snapshot (exclusive with tintFormulaId) */
  tintShadeId?: string | null;
  tintShadeBrand?: string | null;
  tintShadeCode?: string | null;
  tintShadeName?: string | null;
}
