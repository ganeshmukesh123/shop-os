import {
  allocateOldestFirst,
  assertLedgerEntrySign,
  checkPartyCredit,
  CoreError,
  daysBetweenBusinessDates,
  openAmounts,
  reverseAllocations,
  type ILedgerAllocationRecord,
  type IPartyCreditCheckResult,
  type Paise,
} from "@shopos/core";
import type { DB, Handle } from "../../db/connection";
import { nowMs } from "../../db/ids";
import type { ICtx } from "../../db/seed";
import {
  LedgerRepository,
  type IInsertLedgerEntryInput,
  type IStoredLedgerEntry,
} from "../../repositories/LedgerRepository";

export interface ILedgerBalanceMismatch {
  partyId: string;
  storedBalancePaise: Paise;
  summedBalancePaise: Paise;
}

export interface ILedgerVerifyResult {
  partiesChecked: number;
  mismatches: ILedgerBalanceMismatch[];
}

export interface IOpenPartyDebt {
  entry: IStoredLedgerEntry;
  openPaise: Paise;
}

/**
 * The single writer for `party_ledger_entry`, `ledger_allocation`, and `party_balance` (spec 004).
 * Every post writes the entry and updates the projection inside the caller's transaction.
 */
export class LedgerService {
  readonly repo: LedgerRepository;

  constructor(
    private readonly db: DB,
    ctx: ICtx,
  ) {
    this.repo = new LedgerRepository(db, ctx);
  }

  postInTx(
    tx: Handle,
    input: IInsertLedgerEntryInput,
  ): { entry: IStoredLedgerEntry; balancePaise: Paise } {
    assertLedgerEntrySign(input.entryType, input.amountPaise);
    const occurredAt = input.occurredAt ?? nowMs();
    const entry = this.repo.insertEntry(tx, { ...input, occurredAt });
    const balancePaise = this.repo.adjustBalance(tx, input.partyId, input.amountPaise, occurredAt);
    return { entry, balancePaise };
  }

  /**
   * Lists open receivable debt entries (positive `bill_credit` that is not cancelled, plus
   * positive `opening_balance`) and their current open amounts.
   */
  listOpenDebtsInTx(tx: Handle, partyId: string): IOpenPartyDebt[] {
    const entries = this.repo.listEntriesForParty(partyId, tx);
    const cancelledBillIds = new Set(
      entries
        .filter((entry) => entry.entryType === "bill_cancel_reverse" && entry.docId)
        .map((entry) => entry.docId!),
    );
    const debtEntries = entries.filter((entry) => {
      if (entry.entryType === "bill_credit") {
        return !entry.docId || !cancelledBillIds.has(entry.docId);
      }
      return entry.entryType === "opening_balance" && entry.amountPaise > 0;
    });
    const allocations = this.repo.listAllocationsForEntries(
      entries.map((entry) => entry.id),
      tx,
    );
    const opened = openAmounts(debtEntries, allocations);
    const byId = new Map(debtEntries.map((entry) => [entry.id, entry]));
    return opened
      .filter((item) => item.openPaise > 0)
      .map((item) => ({ entry: byId.get(item.id)!, openPaise: item.openPaise }));
  }

  /** Finds unallocated settling entries (payments, credit notes, negative opening balances). */
  listAvailableCreditsInTx(
    tx: Handle,
    partyId: string,
  ): Array<{ entry: IStoredLedgerEntry; availablePaise: Paise }> {
    const entries = this.repo.listEntriesForParty(partyId, tx);
    const reversedPaymentIds = new Set(
      entries
        .filter((entry) => entry.entryType === "payment_reverse" && entry.docId)
        .map((entry) => entry.docId!),
    );
    const creditEntries = entries.filter((entry) => {
      if (entry.entryType === "payment") {
        return !entry.docId || !reversedPaymentIds.has(entry.docId);
      }
      if (entry.entryType === "credit_note") return true;
      return entry.entryType === "opening_balance" && entry.amountPaise < 0;
    });
    if (creditEntries.length === 0) return [];
    const allocations = this.repo.listAllocationsForEntries(
      creditEntries.map((entry) => entry.id),
      tx,
    );
    const usedByCredit = new Map<string, number>();
    for (const allocation of allocations) {
      usedByCredit.set(
        allocation.settlingEntryId,
        (usedByCredit.get(allocation.settlingEntryId) ?? 0) + allocation.amountPaise,
      );
    }
    return creditEntries
      .map((entry) => ({
        entry,
        availablePaise: Math.max(
          0,
          Math.abs(entry.amountPaise) - (usedByCredit.get(entry.id) ?? 0),
        ),
      }))
      .filter((item) => item.availablePaise > 0);
  }

  /** Automatically applies any existing advance credit to a newly posted positive debt entry. */
  applyAdvanceToDebtInTx(
    tx: Handle,
    partyId: string,
    debtEntry: IStoredLedgerEntry,
    atMs = nowMs(),
  ): ILedgerAllocationRecord[] {
    if (debtEntry.amountPaise <= 0) return [];
    let remaining = debtEntry.amountPaise;
    const credits = this.listAvailableCreditsInTx(tx, partyId);
    const created: ILedgerAllocationRecord[] = [];
    for (const credit of credits) {
      if (remaining <= 0) break;
      const applied = Math.min(remaining, credit.availablePaise);
      if (applied > 0) {
        const record: ILedgerAllocationRecord = {
          settlingEntryId: credit.entry.id,
          settledEntryId: debtEntry.id,
          amountPaise: applied,
        };
        this.repo.insertAllocation(tx, record, atMs);
        created.push(record);
        remaining -= applied;
      }
    }
    return created;
  }

  /**
   * Credit bill cancellation rule (data-model.md):
   * Append bill_cancel_reverse, unwind active allocations on the cancelled bill, and apply the
   * released credit oldest-first onto the party's other open debts in the same transaction.
   */
  reverseBillCreditInTx(
    tx: Handle,
    input: {
      billId: string;
      businessDate: string;
      note?: string | null;
      userId?: string | null;
      occurredAt?: number;
    },
  ): {
    reversalEntry: IStoredLedgerEntry | null;
    releasedAllocations: ILedgerAllocationRecord[];
    reappliedAllocations: ILedgerAllocationRecord[];
  } {
    const billEntry = this.repo.getBillCreditEntry(input.billId, tx);
    if (!billEntry) {
      return { reversalEntry: null, releasedAllocations: [], reappliedAllocations: [] };
    }
    const atMs = input.occurredAt ?? nowMs();
    const { entry: reversalEntry } = this.postInTx(tx, {
      partyId: billEntry.partyId,
      entryType: "bill_cancel_reverse",
      amountPaise: -billEntry.amountPaise,
      docType: "bill",
      docId: input.billId,
      businessDate: input.businessDate,
      note: input.note ?? null,
      userId: input.userId ?? null,
      occurredAt: atMs,
    });

    const activeOnBill = this.repo.listAllocationsForSettledEntry(billEntry.id, tx);
    const releasedAllocations = reverseAllocations(activeOnBill);
    for (const releaseRow of releasedAllocations) {
      this.repo.insertAllocation(tx, releaseRow, atMs);
    }

    const reappliedAllocations: ILedgerAllocationRecord[] = [];
    for (const releaseRow of releasedAllocations) {
      const releasedAmount = Math.abs(releaseRow.amountPaise);
      const otherOpenDebts = this.listOpenDebtsInTx(tx, billEntry.partyId).map((item) => ({
        id: item.entry.id,
        businessDate: item.entry.businessDate,
        amountPaise: item.entry.amountPaise,
        openPaise: item.openPaise,
      }));
      const plan = allocateOldestFirst(otherOpenDebts, releasedAmount);
      for (const line of plan.allocations) {
        const applied: ILedgerAllocationRecord = {
          settlingEntryId: releaseRow.settlingEntryId,
          settledEntryId: line.settledEntryId,
          amountPaise: line.amountPaise,
        };
        this.repo.insertAllocation(tx, applied, atMs);
        reappliedAllocations.push(applied);
      }
    }

    return { reversalEntry, releasedAllocations, reappliedAllocations };
  }

  checkCreditInTx(
    tx: Handle,
    input: { partyId: string; newCreditPaise: Paise; todayBusinessDate: string },
  ): IPartyCreditCheckResult {
    const profile = this.repo.getPartyCreditProfile(input.partyId, tx);
    if (!profile) throw new CoreError("NOT_FOUND", "Party not found.");
    const balancePaise = this.repo.getStoredBalance(input.partyId, tx);
    const openDebts = this.listOpenDebtsInTx(tx, input.partyId);
    const billIds = openDebts
      .filter((item) => item.entry.docType === "bill" && item.entry.docId)
      .map((item) => item.entry.docId!);
    const billNos = this.repo.getBillNumbers(billIds, tx);

    const overdueBills = openDebts
      .filter((item) => item.entry.docType === "bill" && item.entry.docId)
      .map((item) => ({
        billNo: billNos.get(item.entry.docId!) ?? item.entry.docId!,
        ageDays: daysBetweenBusinessDates(item.entry.businessDate, input.todayBusinessDate),
        openPaise: item.openPaise,
      }));

    return checkPartyCredit({
      limitPaise: profile.creditLimitPaise,
      balancePaise,
      newCreditPaise: input.newCreditPaise,
      creditDays: profile.creditDays,
      overdueBills,
    });
  }

  /** Compares every party_balance row against SUM(party_ledger_entry.amount_paise) without silently mutating. */
  verify(): ILedgerVerifyResult {
    const rows = this.repo.listBalanceAuditRows();
    const mismatches = rows.filter((row) => row.storedBalancePaise !== row.summedBalancePaise);
    if (mismatches.length > 0) {
      const sample = mismatches[0]!;
      this.repo.recordBalanceMismatchException(
        `Party balance mismatch for ${mismatches.length} party(ies); first ${sample.partyId} stored ${sample.storedBalancePaise} vs sum ${sample.summedBalancePaise}`,
      );
    }
    return { partiesChecked: rows.length, mismatches };
  }

  /** Explicit rebuild of `party_balance` from `party_ledger_entry` (never run automatically on mismatch). */
  rebuildPartyBalances(): { partiesRebuilt: number } {
    const atMs = nowMs();
    return this.db.transaction((tx) => {
      const rows = this.repo.listBalanceAuditRows(tx);
      for (const row of rows) {
        this.repo.setBalance(tx, row.partyId, row.summedBalancePaise, atMs);
      }
      return { partiesRebuilt: rows.length };
    });
  }
}
