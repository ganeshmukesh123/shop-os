import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import type { ILedgerAllocationRecord, IPaymentRecord, PaymentReceiptMode } from "@shopos/core";
import type { DB, Handle } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import {
  ledgerAllocation,
  numberSeries,
  party,
  partyLedgerEntry,
  payment,
  reminderLog,
} from "../db/schema";
import type { ICtx } from "../db/seed";

export function formatReceiptNumber(
  counterCode: string,
  financialYear: string,
  seq: number,
): string {
  const normalizedCounter = counterCode.trim().toUpperCase().replace(/^C/, "");
  const seqText = String(seq).padStart(5, "0");
  return `RC${normalizedCounter}/${financialYear}/${seqText}`.slice(0, 16);
}

export class PaymentRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  nextReceiptSeq(
    tx: Handle,
    counterCode: string,
    financialYear: string,
    atMs = nowMs(),
  ): { seq: number; numberSeriesId: string; receiptNo: string } {
    const template = "RC{counter}/{fy}/{seq5}";
    const row = tx
      .insert(numberSeries)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        counterCode,
        financialYear,
        docKind: "receipt",
        template,
        lastSeq: 1,
      })
      .onConflictDoUpdate({
        target: [
          numberSeries.shopId,
          numberSeries.counterCode,
          numberSeries.financialYear,
          numberSeries.docKind,
        ],
        set: { lastSeq: sql`${numberSeries.lastSeq} + 1`, template, updatedAt: atMs },
      })
      .returning({ seq: numberSeries.lastSeq, numberSeriesId: numberSeries.id })
      .get();
    return {
      seq: row.seq,
      numberSeriesId: row.numberSeriesId,
      receiptNo: formatReceiptNumber(counterCode, financialYear, row.seq),
    };
  }

  hasUpiReference(tx: Handle, reference: string): boolean {
    const found = tx
      .select({ id: payment.id })
      .from(payment)
      .where(
        and(
          eq(payment.businessId, this.ctx.businessId),
          eq(payment.mode, "upi"),
          eq(payment.reference, reference),
        ),
      )
      .get();
    if (found) return true;

    // Also check bill_tender when feature 003's `reference` column is present on bill_tender.
    const cols = tx.all<{ name: string }>(sql`pragma table_info('bill_tender')`);
    if (cols.some((col) => col.name === "reference")) {
      const tenderMatch = tx.get<{ id: string }>(
        sql`select id from bill_tender where business_id = ${this.ctx.businessId} and mode = 'upi' and reference = ${reference} limit 1`,
      );
      if (tenderMatch) return true;
    }
    return false;
  }

  findByClientPaymentId(tx: Handle, clientPaymentId: string): IPaymentRecord | null {
    const row = tx
      .select({
        id: payment.id,
        clientPaymentId: payment.clientPaymentId,
        direction: payment.direction,
        partyId: payment.partyId,
        partyName: party.name,
        mode: payment.mode,
        amountPaise: payment.amountPaise,
        reference: payment.reference,
        chequeNo: payment.chequeNo,
        chequeBank: payment.chequeBank,
        chequeDate: payment.chequeDate,
        receiptNo: payment.receiptNo,
        businessDate: payment.businessDate,
        receivedAt: payment.receivedAt,
      })
      .from(payment)
      .innerJoin(party, eq(payment.partyId, party.id))
      .where(and(eq(payment.shopId, this.ctx.shopId), eq(payment.clientPaymentId, clientPaymentId)))
      .get();
    if (!row) return null;
    const isReversed = this.hasReversal(tx, row.id);
    return {
      ...row,
      direction: row.direction as "in" | "out",
      mode: row.mode as PaymentReceiptMode,
      isReversed,
    };
  }

  getById(id: string, tx: Handle = this.db): IPaymentRecord | null {
    const row = tx
      .select({
        id: payment.id,
        clientPaymentId: payment.clientPaymentId,
        direction: payment.direction,
        partyId: payment.partyId,
        partyName: party.name,
        mode: payment.mode,
        amountPaise: payment.amountPaise,
        reference: payment.reference,
        chequeNo: payment.chequeNo,
        chequeBank: payment.chequeBank,
        chequeDate: payment.chequeDate,
        receiptNo: payment.receiptNo,
        businessDate: payment.businessDate,
        receivedAt: payment.receivedAt,
      })
      .from(payment)
      .innerJoin(party, eq(payment.partyId, party.id))
      .where(and(eq(payment.businessId, this.ctx.businessId), eq(payment.id, id)))
      .get();
    if (!row) return null;
    const isReversed = this.hasReversal(tx, row.id);
    return {
      ...row,
      direction: row.direction as "in" | "out",
      mode: row.mode as PaymentReceiptMode,
      isReversed,
    };
  }

  insertPayment(
    tx: Handle,
    input: {
      id: string;
      clientPaymentId: string;
      partyId: string;
      mode: PaymentReceiptMode;
      amountPaise: number;
      reference: string | null;
      chequeNo: string | null;
      chequeBank: string | null;
      chequeDate: string | null;
      receiptNo: string;
      numberSeriesId: string;
      seq: number;
      businessDate: string;
      receivedAt: number;
      userId: string | null;
    },
  ): void {
    tx.insert(payment)
      .values({
        id: input.id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.receivedAt,
        updatedAt: input.receivedAt,
        clientPaymentId: input.clientPaymentId,
        direction: "in",
        partyId: input.partyId,
        mode: input.mode,
        amountPaise: input.amountPaise,
        reference: input.reference,
        chequeNo: input.chequeNo,
        chequeBank: input.chequeBank,
        chequeDate: input.chequeDate,
        receiptNo: input.receiptNo,
        numberSeriesId: input.numberSeriesId,
        seq: input.seq,
        businessDate: input.businessDate,
        receivedAt: input.receivedAt,
        userId: input.userId,
        deviceId: this.ctx.deviceId,
      })
      .run();
  }

  listPayments(input: { partyId?: string; from?: string; to?: string }): IPaymentRecord[] {
    const conditions = [eq(payment.businessId, this.ctx.businessId)];
    if (input.partyId) conditions.push(eq(payment.partyId, input.partyId));
    if (input.from) conditions.push(gte(payment.businessDate, input.from));
    if (input.to) conditions.push(lte(payment.businessDate, input.to));

    const rows = this.db
      .select({
        id: payment.id,
        clientPaymentId: payment.clientPaymentId,
        direction: payment.direction,
        partyId: payment.partyId,
        partyName: party.name,
        mode: payment.mode,
        amountPaise: payment.amountPaise,
        reference: payment.reference,
        chequeNo: payment.chequeNo,
        chequeBank: payment.chequeBank,
        chequeDate: payment.chequeDate,
        receiptNo: payment.receiptNo,
        businessDate: payment.businessDate,
        receivedAt: payment.receivedAt,
      })
      .from(payment)
      .innerJoin(party, eq(payment.partyId, party.id))
      .where(and(...conditions))
      .orderBy(desc(payment.receivedAt))
      .all();

    const reversedRows = this.db
      .select({ docId: partyLedgerEntry.docId })
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.entryType, "payment_reverse"),
        ),
      )
      .all();
    const reversedSet = new Set(reversedRows.map((row) => row.docId).filter(Boolean));

    return rows.map((row) => ({
      ...row,
      direction: row.direction as "in" | "out",
      mode: row.mode as PaymentReceiptMode,
      isReversed: reversedSet.has(row.id),
    }));
  }

  hasReversal(tx: Handle, paymentId: string): boolean {
    const found = tx
      .select({ id: partyLedgerEntry.id })
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.entryType, "payment_reverse"),
          eq(partyLedgerEntry.docType, "payment"),
          eq(partyLedgerEntry.docId, paymentId),
        ),
      )
      .get();
    return Boolean(found);
  }

  getPaymentLedgerEntry(tx: Handle, paymentId: string) {
    return tx
      .select()
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.entryType, "payment"),
          eq(partyLedgerEntry.docType, "payment"),
          eq(partyLedgerEntry.docId, paymentId),
        ),
      )
      .get();
  }

  listAllocationsForSettlingEntry(tx: Handle, settlingEntryId: string): ILedgerAllocationRecord[] {
    return tx
      .select({
        settlingEntryId: ledgerAllocation.settlingEntryId,
        settledEntryId: ledgerAllocation.settledEntryId,
        amountPaise: ledgerAllocation.amountPaise,
      })
      .from(ledgerAllocation)
      .where(
        and(
          eq(ledgerAllocation.businessId, this.ctx.businessId),
          eq(ledgerAllocation.settlingEntryId, settlingEntryId),
        ),
      )
      .all();
  }

  findDebtEntriesByBillOrEntryIds(
    tx: Handle,
    ids: readonly string[],
  ): Array<{ id: string; docId: string | null; partyId: string }> {
    if (ids.length === 0) return [];
    const byEntry = tx
      .select({
        id: partyLedgerEntry.id,
        docId: partyLedgerEntry.docId,
        partyId: partyLedgerEntry.partyId,
      })
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          inArray(partyLedgerEntry.id, [...ids]),
        ),
      )
      .all();
    const byBill = tx
      .select({
        id: partyLedgerEntry.id,
        docId: partyLedgerEntry.docId,
        partyId: partyLedgerEntry.partyId,
      })
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.entryType, "bill_credit"),
          eq(partyLedgerEntry.docType, "bill"),
          inArray(partyLedgerEntry.docId, [...ids]),
        ),
      )
      .all();
    const dedup = new Map<string, { id: string; docId: string | null; partyId: string }>();
    for (const row of [...byEntry, ...byBill]) dedup.set(row.id, row);
    return [...dedup.values()];
  }

  recordReceiptShareLog(input: {
    partyId: string;
    phone: string;
    amountPaise: number;
    userId: string | null;
    preparedAt: number;
  }): void {
    this.db
      .insert(reminderLog)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: input.preparedAt,
        updatedAt: input.preparedAt,
        partyId: input.partyId,
        kind: "receipt",
        templateCode: "receipt_en",
        language: "en",
        channel: "whatsapp_link",
        phone: input.phone,
        amountPaise: input.amountPaise,
        preparedAt: input.preparedAt,
        userId: input.userId,
      })
      .run();
  }
}
