import { CoreError } from "../errors";
import { assertPaise, type Paise } from "../money";

export interface IDebtEntry {
  id: string;
  businessDate: string;
  amountPaise: Paise;
}

export interface ILedgerAllocationRecord {
  settlingEntryId: string;
  settledEntryId: string;
  amountPaise: Paise;
}

export interface IOpenDebt extends IDebtEntry {
  openPaise: Paise;
}

export interface IAllocationLine {
  settledEntryId: string;
  amountPaise: Paise;
}

export interface IAllocationResult {
  allocations: IAllocationLine[];
  unallocatedPaise: Paise;
}

export function openAmounts(
  debits: readonly IDebtEntry[],
  allocations: readonly ILedgerAllocationRecord[],
): IOpenDebt[] {
  const netByDebt = new Map<string, number>();
  for (const allocation of allocations) {
    assertPaise(allocation.amountPaise, "allocation amount");
    const previous = netByDebt.get(allocation.settledEntryId) ?? 0;
    netByDebt.set(allocation.settledEntryId, assertPaise(previous + allocation.amountPaise));
  }

  return debits.map((debt) => {
    assertPaise(debt.amountPaise, "debt amount");
    const originalMagnitude = Math.abs(debt.amountPaise);
    const allocatedMagnitude = netByDebt.get(debt.id) ?? 0;
    const remainingMagnitude = Math.max(0, originalMagnitude - allocatedMagnitude);
    let signedOpen = 0;
    if (remainingMagnitude > 0) {
      signedOpen = debt.amountPaise < 0 ? -remainingMagnitude : remainingMagnitude;
    }
    return { ...debt, openPaise: signedOpen };
  });
}

function compareByDateThenId(first: IOpenDebt, second: IOpenDebt): number {
  const dateOrder = first.businessDate.localeCompare(second.businessDate);
  if (dateOrder !== 0) return dateOrder;
  return first.id.localeCompare(second.id);
}

/**
 * Allocates `creditPaise` against `openDebits` using absolute magnitudes so the same rule handles
 * customer receivables (positive debts) and distributor payables (negative purchase bills).
 */
export function allocateOldestFirst(
  openDebits: readonly IOpenDebt[],
  creditPaise: Paise,
  selectedDebitIds?: readonly string[],
): IAllocationResult {
  assertPaise(creditPaise, "credit amount");
  let remaining = Math.abs(creditPaise);
  if (remaining === 0) return { allocations: [], unallocatedPaise: 0 };

  const selectedSet = new Set(selectedDebitIds ?? []);
  const selectedRank = new Map<string, number>();
  (selectedDebitIds ?? []).forEach((debitId, rank) => {
    if (!selectedRank.has(debitId)) selectedRank.set(debitId, rank);
  });

  const prioritized = [...openDebits]
    .filter((debt) => Math.abs(assertPaise(debt.openPaise, "open amount")) > 0)
    .sort((first, second) => {
      const firstSelected = selectedSet.has(first.id);
      const secondSelected = selectedSet.has(second.id);
      if (firstSelected && secondSelected) {
        return (selectedRank.get(first.id) ?? 0) - (selectedRank.get(second.id) ?? 0);
      }
      if (firstSelected) return -1;
      if (secondSelected) return 1;
      return compareByDateThenId(first, second);
    });

  const allocations: IAllocationLine[] = [];
  for (const debt of prioritized) {
    if (remaining === 0) break;
    const openMagnitude = Math.abs(debt.openPaise);
    const applied = Math.min(remaining, openMagnitude);
    if (applied > 0) {
      allocations.push({ settledEntryId: debt.id, amountPaise: applied });
      remaining -= applied;
    }
  }

  return { allocations, unallocatedPaise: remaining };
}

/** Produces negative allocation rows that unwind only the currently active net allocations. */
export function reverseAllocations(
  allocations: readonly ILedgerAllocationRecord[],
): ILedgerAllocationRecord[] {
  const netByPair = new Map<string, ILedgerAllocationRecord>();
  for (const allocation of allocations) {
    assertPaise(allocation.amountPaise, "allocation amount");
    const pairKey = `${allocation.settlingEntryId}::${allocation.settledEntryId}`;
    const existing = netByPair.get(pairKey);
    if (existing) {
      existing.amountPaise = assertPaise(existing.amountPaise + allocation.amountPaise);
    } else {
      netByPair.set(pairKey, { ...allocation });
    }
  }

  const reversals: ILedgerAllocationRecord[] = [];
  for (const pair of netByPair.values()) {
    if (pair.amountPaise < 0) {
      throw new CoreError("INVALID_AMOUNT", "Net allocation cannot be negative");
    }
    if (pair.amountPaise > 0) {
      reversals.push({
        settlingEntryId: pair.settlingEntryId,
        settledEntryId: pair.settledEntryId,
        amountPaise: -pair.amountPaise,
      });
    }
  }
  return reversals;
}
