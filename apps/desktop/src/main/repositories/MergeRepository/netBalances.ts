import type { IMergeMove } from "@shopos/core";

/**
 * Net the stock that came in to each location and batch against the stock that went out of it,
 * keeping only non-zero balances, ordered by location. A transfer counts at both of its ends:
 * 4 received on the shop floor, 1 moved to the godown gives shop floor 3 and godown 1.
 */
export function netBalances(
  inTotals: readonly IMergeMove[],
  outTotals: readonly IMergeMove[],
): IMergeMove[] {
  const balancesByKey = new Map<string, IMergeMove>();
  const addTotal = (total: IMergeMove, sign: 1 | -1) => {
    const key = `${total.locationId}|${total.batchId ?? ""}`;
    const current = balancesByKey.get(key) ?? { ...total, qtyMilli: 0 };
    balancesByKey.set(key, { ...current, qtyMilli: current.qtyMilli + sign * total.qtyMilli });
  };
  inTotals.forEach((total) => addTotal(total, 1));
  outTotals.forEach((total) => addTotal(total, -1));
  return [...balancesByKey.values()]
    .filter((balance) => balance.qtyMilli !== 0)
    .sort((left, right) => left.locationId.localeCompare(right.locationId));
}
