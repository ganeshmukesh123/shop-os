import { and, asc, eq, sql } from "drizzle-orm";
import { CoreError, findCurrentVersion, localIsoOf } from "@shopos/core";
import type { IBill, IBillLine, PaymentMode } from "@shopos/core";
import type { Handle } from "../../db/connection";
import { isoOfMs, newId, nowMs } from "../../db/ids";
import { bill, billLine, billTender, draftBill, numberSeries } from "../../db/schema";
import type { ICtx } from "../../db/seed";
import { colorantsOfLines, machineTintFields, optionalLineFields, withTint } from "./billLineTints";
import type { INewBill, INewLine } from "./BillRepository.types";

/**
 * The payment mode is not on the bill row: it is the label on the bill's tender (D18). The time is
 * shown in the zone the bill was saved in, so a reprint matches even after the shop changes its zone.
 */
export const toBill = (billRow: typeof bill.$inferSelect, paymentMode: PaymentMode): IBill => ({
  id: billRow.id,
  number: billRow.billNo,
  versionNo: billRow.versionNo,
  seriesCode: billRow.counterCode,
  seq: billRow.seq,
  billDate: localIsoOf(billRow.billedAt, billRow.timeZone),
  ...(billRow.partyId !== null && { partyId: billRow.partyId }),
  ...(billRow.priceTierId !== null && { priceTierId: billRow.priceTierId }),
  ...(billRow.placeOfSupplyState !== null && { placeOfSupplyState: billRow.placeOfSupplyState }),
  ...(billRow.quotationId !== null && { quotationId: billRow.quotationId }),
  customerName: billRow.customerName,
  docTitle: billRow.docTitle,
  paymentMode,
  linesTotalPaise: billRow.subtotalPaise,
  billDiscountPaise: billRow.billDiscountPaise,
  roundOffPaise: billRow.roundOffPaise,
  grandTotalPaise: billRow.totalPaise,
  status: billRow.status as IBill["status"],
  cancelReason: billRow.cancelReason,
  cancelledAt: billRow.cancelledAt === null ? null : isoOfMs(billRow.cancelledAt),
});

const toLine = (lineRow: typeof billLine.$inferSelect): IBillLine => ({
  id: lineRow.id,
  billId: lineRow.billId,
  lineNo: lineRow.lineNo,
  itemId: lineRow.variantId,
  itemNameSnapshot: lineRow.itemNameSnapshot,
  unitSnapshot: lineRow.unitSnapshot,
  quantityMilli: lineRow.qtyBaseMilli,
  ratePaise: lineRow.unitPricePaise,
  lineDiscountPaise: lineRow.lineDiscountPaise,
  billDiscountSharePaise: lineRow.billDiscountSharePaise,
  amountPaise: lineRow.amountPaise,
  ...(lineRow.batchId !== null && { batchId: lineRow.batchId }),
  ...(lineRow.mrpCapPaise !== null && { mrpCapPaise: lineRow.mrpCapPaise }),
  isManualPrice: lineRow.isManualPrice === 1,
  ...(lineRow.costPaise !== null && { costPaise: lineRow.costPaise }),
  ...(lineRow.approvalId !== null && { approvalId: lineRow.approvalId }),
  ...(lineRow.quotationLineId !== null && { quotationLineId: lineRow.quotationLineId }),
  ...(lineRow.tintShadeId !== null && {
    tintShade: {
      brand: lineRow.tintShadeBrand ?? "",
      code: lineRow.tintShadeCode ?? "",
      name: lineRow.tintShadeName ?? "",
    },
  }),
  isReturnable: lineRow.isReturnable === 1,
});

/** Saved bills are insert-only here; the database triggers also forbid edits and deletes. */
export class BillRepository {
  constructor(
    private readonly databaseHandle: Handle,
    private readonly ctx: ICtx,
  ) {}

  private base() {
    const now = nowMs();
    return {
      id: newId(),
      businessId: this.ctx.businessId,
      shopId: this.ctx.shopId,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Increment and return the next sequence of a series, with the series id the bill will point at.
   * The series keeps the template last used with it. Must run inside the bill-save transaction.
   */
  nextSeq(
    counterCode: string,
    financialYear: string,
    template: string,
  ): { seq: number; numberSeriesId: string } {
    const now = nowMs();
    const row = this.databaseHandle
      .insert(numberSeries)
      .values({ ...this.base(), counterCode, financialYear, docKind: "bill", template, lastSeq: 1 })
      .onConflictDoUpdate({
        target: [
          numberSeries.shopId,
          numberSeries.counterCode,
          numberSeries.financialYear,
          numberSeries.docKind,
        ],
        set: { lastSeq: sql`${numberSeries.lastSeq} + 1`, template, updatedAt: now },
      })
      .returning({ seq: numberSeries.lastSeq, numberSeriesId: numberSeries.id })
      .get();
    return row;
  }

  /**
   * The domain names (number, seriesCode, ...) are stored as bill_no, counter_code, ... (D18).
   * The payment mode is written as the bill's one tender, in the same transaction as the bill.
   */
  insertBillHeader(newBill: INewBill): IBill {
    const billRow = this.databaseHandle
      .insert(bill)
      .values({
        ...this.base(),
        userId: newBill.userId ?? null,
        deviceId: this.ctx.deviceId,
        counterCode: newBill.seriesCode,
        billNo: newBill.number,
        financialYear: newBill.financialYear,
        numberSeriesId: newBill.numberSeriesId,
        seq: newBill.seq,
        billedAt: newBill.billedAt,
        businessDate: newBill.businessDate,
        partyId: newBill.partyId ?? null,
        priceTierId: newBill.priceTierId ?? null,
        ...(newBill.placeOfSupplyState ? { placeOfSupplyState: newBill.placeOfSupplyState } : {}),
        quotationId: newBill.quotationId ?? null,
        customerName: newBill.customerName,
        clientBillId: newBill.clientBillId,
        subtotalPaise: newBill.linesTotalPaise,
        billDiscountPaise: newBill.billDiscountPaise,
        roundOffPaise: newBill.roundOffPaise,
        totalPaise: newBill.grandTotalPaise,
        docTitle: newBill.docTitle,
        timeZone: newBill.timeZone,
        status: "posted",
      })
      .returning()
      .get();
    return toBill(billRow, newBill.paymentMode);
  }

  insertTender(
    billId: string,
    mode: PaymentMode,
    amountPaise: number,
    approvalId: string | null = null,
  ): void {
    this.databaseHandle
      .insert(billTender)
      .values({
        ...this.base(),
        billId,
        mode,
        amountPaise,
        status: "label",
        approvalId,
      })
      .run();
  }

  insertBill(newBill: INewBill): IBill {
    const saved = this.insertBillHeader(newBill);
    this.insertTender(
      saved.id,
      newBill.paymentMode,
      saved.grandTotalPaise,
      newBill.creditApprovalId ?? null,
    );
    return saved;
  }

  insertLines(billId: string, lines: INewLine[]): IBillLine[] {
    return lines.map((newLine) =>
      toLine(
        this.databaseHandle
          .insert(billLine)
          .values({
            ...this.base(),
            billId,
            lineNo: newLine.lineNo,
            variantId: newLine.itemId,
            itemNameSnapshot: newLine.itemNameSnapshot,
            unitSnapshot: newLine.unitSnapshot,
            qtyBaseMilli: newLine.quantityMilli,
            unitPricePaise: newLine.ratePaise,
            lineDiscountPaise: newLine.lineDiscountPaise,
            amountPaise: newLine.amountPaise,
            ...optionalLineFields(newLine),
            ...machineTintFields(newLine),
          })
          .returning()
          .get(),
      ),
    );
  }

  /** The bill already saved for this idempotency key, if any (so a retried save returns the first bill). */
  findByClientBillId(clientBillId: string): { bill: IBill; lines: IBillLine[] } | null {
    const existingRow = this.databaseHandle
      .select({ id: bill.id })
      .from(bill)
      .where(and(eq(bill.shopId, this.ctx.shopId), eq(bill.clientBillId, clientBillId)))
      .get();
    return existingRow ? this.get(existingRow.id) : null;
  }

  private tenderMode(billId: string): PaymentMode {
    const tenderRow = this.databaseHandle
      .select({ mode: billTender.mode })
      .from(billTender)
      .where(eq(billTender.billId, billId))
      .get();
    if (!tenderRow) throw new CoreError("INTERNAL", "This bill has no payment record");
    return tenderRow.mode as PaymentMode;
  }

  /** Reads a specific stored bill version row without forwarding to a newer version. */
  getExactVersion(id: string): { bill: IBill; lines: IBillLine[] } | null {
    const billRow = this.databaseHandle.select().from(bill).where(eq(bill.id, id)).get();
    if (!billRow) return null;
    return this.hydrateBillRow(billRow);
  }

  private hydrateBillRow(billRow: typeof bill.$inferSelect): { bill: IBill; lines: IBillLine[] } {
    const lines = this.databaseHandle
      .select()
      .from(billLine)
      .where(eq(billLine.billId, billRow.id))
      .orderBy(asc(billLine.lineNo))
      .all();
    const colorantsOf = colorantsOfLines(
      this.databaseHandle,
      lines.map((lineRow) => lineRow.id),
    );
    return {
      bill: toBill(billRow, this.tenderMode(billRow.id)),
      lines: lines.map((lineRow) => withTint(toLine(lineRow), lineRow, colorantsOf)),
    };
  }

  /** Lists all versions sharing a bill number, oldest first (spec 003 T020). */
  listVersionsByBillNo(billNo: string): Array<{ bill: IBill; lines: IBillLine[] }> {
    const rows = this.databaseHandle
      .select()
      .from(bill)
      .where(and(eq(bill.shopId, this.ctx.shopId), eq(bill.billNo, billNo)))
      .orderBy(asc(bill.versionNo), asc(bill.billedAt), asc(bill.id))
      .all();
    return rows.map((row) => this.hydrateBillRow(row));
  }

  /**
   * Resolves the current version for a bill id (spec 003 T020): if a newer version replaced this
   * row, returns the winning current leaf so bills.get, reprint, and cancel always act on it.
   */
  get(id: string): { bill: IBill; lines: IBillLine[] } | null {
    const billRow = this.databaseHandle.select().from(bill).where(eq(bill.id, id)).get();
    if (!billRow) return null;
    const siblings = this.databaseHandle
      .select()
      .from(bill)
      .where(and(eq(bill.shopId, billRow.shopId), eq(bill.billNo, billRow.billNo)))
      .all();
    if (siblings.length <= 1) return this.hydrateBillRow(billRow);
    const { current } = findCurrentVersion(siblings);
    return this.hydrateBillRow(current);
  }

  // ----- draft (crash recovery; not a financial record) -----
  saveDraft(payload: unknown): void {
    this.databaseHandle.delete(draftBill).run();
    this.databaseHandle
      .insert(draftBill)
      .values({ ...this.base(), payload: JSON.stringify(payload) })
      .run();
  }

  loadDraft(): unknown | null {
    const draftRow = this.databaseHandle.select().from(draftBill).get();
    return draftRow ? (JSON.parse(draftRow.payload) as unknown) : null;
  }

  clearDraft(): void {
    this.databaseHandle.delete(draftBill).run();
  }
}
