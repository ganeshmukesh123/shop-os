import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { ILedgerAllocationRecord, LedgerEntryType, Paise } from "@shopos/core";
import type { DB, Handle } from "../db/connection";
import { newId, nowMs } from "../db/ids";
import {
  bill,
  exceptionEvent,
  exceptionKind,
  ledgerAllocation,
  party,
  partyBalance,
  partyLedgerEntry,
} from "../db/schema";
import type { ICtx } from "../db/seed";

export interface IStoredLedgerEntry {
  id: string;
  partyId: string;
  entryType: LedgerEntryType;
  amountPaise: Paise;
  docType: string | null;
  docId: string | null;
  businessDate: string;
  note: string | null;
  approvalId: string | null;
  importBatchId: string | null;
  userId: string | null;
  deviceId: string;
  occurredAt: number;
}

export interface IInsertLedgerEntryInput {
  id?: string;
  partyId: string;
  entryType: LedgerEntryType;
  amountPaise: Paise;
  docType?: string | null;
  docId?: string | null;
  businessDate: string;
  note?: string | null;
  approvalId?: string | null;
  importBatchId?: string | null;
  userId?: string | null;
  occurredAt?: number;
}

export class LedgerRepository {
  constructor(
    private readonly db: DB,
    private readonly ctx: ICtx,
  ) {}

  insertEntry(tx: Handle, input: IInsertLedgerEntryInput): IStoredLedgerEntry {
    const now = input.occurredAt ?? nowMs();
    const id = input.id ?? newId();
    tx.insert(partyLedgerEntry)
      .values({
        id,
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: now,
        updatedAt: now,
        partyId: input.partyId,
        entryType: input.entryType,
        amountPaise: input.amountPaise,
        docType: input.docType ?? null,
        docId: input.docId ?? null,
        businessDate: input.businessDate,
        note: input.note ?? null,
        approvalId: input.approvalId ?? null,
        importBatchId: input.importBatchId ?? null,
        userId: input.userId ?? null,
        deviceId: this.ctx.deviceId,
        occurredAt: now,
      })
      .run();

    return {
      id,
      partyId: input.partyId,
      entryType: input.entryType,
      amountPaise: input.amountPaise,
      docType: input.docType ?? null,
      docId: input.docId ?? null,
      businessDate: input.businessDate,
      note: input.note ?? null,
      approvalId: input.approvalId ?? null,
      importBatchId: input.importBatchId ?? null,
      userId: input.userId ?? null,
      deviceId: this.ctx.deviceId,
      occurredAt: now,
    };
  }

  adjustBalance(tx: Handle, partyId: string, deltaPaise: Paise, atMs = nowMs()): Paise {
    const row = tx
      .insert(partyBalance)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        partyId,
        balancePaise: deltaPaise,
      })
      .onConflictDoUpdate({
        target: [partyBalance.partyId],
        set: {
          balancePaise: sql`${partyBalance.balancePaise} + ${deltaPaise}`,
          updatedAt: atMs,
        },
      })
      .returning({ balancePaise: partyBalance.balancePaise })
      .get();
    return row.balancePaise;
  }

  setBalance(tx: Handle, partyId: string, balancePaise: Paise, atMs = nowMs()): void {
    tx.insert(partyBalance)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        partyId,
        balancePaise,
      })
      .onConflictDoUpdate({
        target: [partyBalance.partyId],
        set: { balancePaise, updatedAt: atMs },
      })
      .run();
  }

  insertAllocation(tx: Handle, allocation: ILedgerAllocationRecord, atMs = nowMs()): void {
    tx.insert(ledgerAllocation)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        settlingEntryId: allocation.settlingEntryId,
        settledEntryId: allocation.settledEntryId,
        amountPaise: allocation.amountPaise,
      })
      .run();
  }

  listEntriesForParty(partyId: string, tx: Handle = this.db): IStoredLedgerEntry[] {
    const rows = tx
      .select()
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.partyId, partyId),
        ),
      )
      .orderBy(asc(partyLedgerEntry.businessDate), asc(partyLedgerEntry.occurredAt))
      .all();
    return rows.map((row) => ({
      id: row.id,
      partyId: row.partyId,
      entryType: row.entryType as LedgerEntryType,
      amountPaise: row.amountPaise,
      docType: row.docType,
      docId: row.docId,
      businessDate: row.businessDate,
      note: row.note,
      approvalId: row.approvalId,
      importBatchId: row.importBatchId,
      userId: row.userId,
      deviceId: row.deviceId,
      occurredAt: row.occurredAt,
    }));
  }

  listAllocationsForEntries(
    entryIds: readonly string[],
    tx: Handle = this.db,
  ): ILedgerAllocationRecord[] {
    if (entryIds.length === 0) return [];
    const rows = tx
      .select({
        settlingEntryId: ledgerAllocation.settlingEntryId,
        settledEntryId: ledgerAllocation.settledEntryId,
        amountPaise: ledgerAllocation.amountPaise,
      })
      .from(ledgerAllocation)
      .where(
        and(
          eq(ledgerAllocation.businessId, this.ctx.businessId),
          sql`(${ledgerAllocation.settlingEntryId} in (${sql.join(
            entryIds.map((entryId) => sql`${entryId}`),
            sql`, `,
          )}) or ${ledgerAllocation.settledEntryId} in (${sql.join(
            entryIds.map((entryId) => sql`${entryId}`),
            sql`, `,
          )}))`,
        ),
      )
      .all();
    return rows;
  }

  listAllocationsForSettledEntry(
    settledEntryId: string,
    tx: Handle = this.db,
  ): ILedgerAllocationRecord[] {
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
          eq(ledgerAllocation.settledEntryId, settledEntryId),
        ),
      )
      .all();
  }

  getBillCreditEntry(billId: string, tx: Handle = this.db): IStoredLedgerEntry | null {
    const row = tx
      .select()
      .from(partyLedgerEntry)
      .where(
        and(
          eq(partyLedgerEntry.businessId, this.ctx.businessId),
          eq(partyLedgerEntry.entryType, "bill_credit"),
          eq(partyLedgerEntry.docType, "bill"),
          eq(partyLedgerEntry.docId, billId),
        ),
      )
      .get();
    if (!row) return null;
    return {
      id: row.id,
      partyId: row.partyId,
      entryType: row.entryType as LedgerEntryType,
      amountPaise: row.amountPaise,
      docType: row.docType,
      docId: row.docId,
      businessDate: row.businessDate,
      note: row.note,
      approvalId: row.approvalId,
      importBatchId: row.importBatchId,
      userId: row.userId,
      deviceId: row.deviceId,
      occurredAt: row.occurredAt,
    };
  }

  getBillNumbers(billIds: readonly string[], tx: Handle = this.db): Map<string, string> {
    if (billIds.length === 0) return new Map();
    const rows = tx
      .select({ id: bill.id, billNo: bill.billNo })
      .from(bill)
      .where(inArray(bill.id, [...billIds]))
      .all();
    return new Map(rows.map((row) => [row.id, row.billNo]));
  }

  getPartyCreditProfile(partyId: string, tx: Handle = this.db) {
    return tx
      .select({
        id: party.id,
        creditLimitPaise: party.creditLimitPaise,
        creditDays: party.creditDays,
      })
      .from(party)
      .where(and(eq(party.businessId, this.ctx.businessId), eq(party.id, partyId)))
      .get();
  }

  getStoredBalance(partyId: string, tx: Handle = this.db): Paise {
    const row = tx
      .select({ balancePaise: partyBalance.balancePaise })
      .from(partyBalance)
      .where(eq(partyBalance.partyId, partyId))
      .get();
    return row?.balancePaise ?? 0;
  }

  listBalanceAuditRows(tx: Handle = this.db): Array<{
    partyId: string;
    storedBalancePaise: Paise;
    summedBalancePaise: Paise;
  }> {
    const parties = tx
      .select({ id: party.id })
      .from(party)
      .where(eq(party.businessId, this.ctx.businessId))
      .all();
    const storedRows = tx
      .select({ partyId: partyBalance.partyId, balancePaise: partyBalance.balancePaise })
      .from(partyBalance)
      .where(eq(partyBalance.businessId, this.ctx.businessId))
      .all();
    const sumRows = tx
      .select({
        partyId: partyLedgerEntry.partyId,
        total: sql<number>`coalesce(sum(${partyLedgerEntry.amountPaise}), 0)`,
      })
      .from(partyLedgerEntry)
      .where(eq(partyLedgerEntry.businessId, this.ctx.businessId))
      .groupBy(partyLedgerEntry.partyId)
      .all();

    const storedByParty = new Map(storedRows.map((row) => [row.partyId, row.balancePaise]));
    const sumByParty = new Map(sumRows.map((row) => [row.partyId, Number(row.total)]));
    const allPartyIds = new Set([
      ...parties.map((row) => row.id),
      ...storedByParty.keys(),
      ...sumByParty.keys(),
    ]);

    return [...allPartyIds].map((partyId) => ({
      partyId,
      storedBalancePaise: storedByParty.get(partyId) ?? 0,
      summedBalancePaise: sumByParty.get(partyId) ?? 0,
    }));
  }

  listOpenItemsForAgeing(partyId?: string): Array<{
    id: string;
    partyId: string;
    partyName: string;
    entryType: string;
    amountPaise: number;
    businessDate: string;
    billNo: string | null;
    allocatedPaise: number;
  }> {
    const partyFilter = partyId ? sql`and e.party_id = ${partyId}` : sql``;
    return this.db.all<{
      id: string;
      partyId: string;
      partyName: string;
      entryType: string;
      amountPaise: number;
      businessDate: string;
      billNo: string | null;
      allocatedPaise: number;
    }>(sql`
      select
        e.id as id,
        e.party_id as partyId,
        p.name as partyName,
        e.entry_type as entryType,
        e.amount_paise as amountPaise,
        e.business_date as businessDate,
        b.bill_no as billNo,
        coalesce(a.alloc_sum, 0) as allocatedPaise
      from party_ledger_entry e
      inner join party p on p.id = e.party_id
      left join (
        select settled_entry_id, sum(amount_paise) as alloc_sum
        from ledger_allocation
        group by settled_entry_id
      ) a on a.settled_entry_id = e.id
      left join bill b on e.doc_type = 'bill' and b.id = e.doc_id
      where e.business_id = ${this.ctx.businessId}
        ${partyFilter}
        and (
          (e.entry_type = 'bill_credit' and not exists (
            select 1 from party_ledger_entry r
            where r.business_id = e.business_id
              and r.entry_type = 'bill_cancel_reverse'
              and r.doc_type = 'bill'
              and r.doc_id = e.doc_id
          ))
          or (e.entry_type = 'opening_balance' and e.amount_paise > 0)
          or (e.entry_type = 'purchase_bill' and e.amount_paise < 0)
        )
        and abs(e.amount_paise) > coalesce(a.alloc_sum, 0)
      order by p.name collate nocase asc, e.business_date asc, e.id asc
    `);
  }

  recordBalanceMismatchException(detail: string, atMs = nowMs()): void {
    this.db
      .insert(exceptionKind)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        code: "ledger_balance_mismatch",
      })
      .onConflictDoNothing()
      .run();

    this.db
      .insert(exceptionEvent)
      .values({
        id: newId(),
        businessId: this.ctx.businessId,
        shopId: this.ctx.shopId,
        createdAt: atMs,
        updatedAt: atMs,
        kind: "ledger_balance_mismatch",
        subjectType: "device",
        subjectIds: JSON.stringify([this.ctx.deviceId]),
        detail: detail.slice(0, 200),
        status: "open",
      })
      .run();
  }
}
