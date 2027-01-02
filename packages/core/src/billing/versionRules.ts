import { CoreError } from "../errors";

export interface IVersionedBillNode {
  id: string;
  versionNo: number;
  previousVersionId: string | null;
  billedAt: number;
  hlc?: string | null;
}

export interface ICurrentVersionResolution<TNode extends IVersionedBillNode> {
  current: TNode;
  hasConflict: boolean;
  losingLeaves: TNode[];
}

/** Same-day edit rule (spec 003 D11, T012): allowed only on the bill's own business date. */
export function canEditBillOnDate(billBusinessDate: string, todayBusinessDate: string): boolean {
  return billBusinessDate === todayBusinessDate;
}

function compareRecency(first: IVersionedBillNode, second: IVersionedBillNode): number {
  if (first.hlc && second.hlc && first.hlc !== second.hlc) {
    return first.hlc.localeCompare(second.hlc);
  }
  if (first.billedAt !== second.billedAt) {
    return first.billedAt - second.billedAt;
  }
  if (first.versionNo !== second.versionNo) {
    return first.versionNo - second.versionNo;
  }
  return first.id.localeCompare(second.id);
}

/**
 * Finds the current version among all rows sharing a bill number (spec 003 D1, T012).
 * A leaf is any version that no other version names as `previousVersionId`.
 * If offline edits forked into multiple leaves, the latest by HLC (or billedAt) wins and
 * `hasConflict: true` is returned with the losing leaves.
 */
export function findCurrentVersion<TNode extends IVersionedBillNode>(
  versions: readonly TNode[],
): ICurrentVersionResolution<TNode> {
  if (versions.length === 0) {
    throw new CoreError("NOT_FOUND", "No bill versions found.");
  }
  const replacedIds = new Set<string>();
  for (const row of versions) {
    if (row.previousVersionId) replacedIds.add(row.previousVersionId);
  }
  const leaves = versions.filter((row) => !replacedIds.has(row.id));
  const candidates = leaves.length > 0 ? leaves : [...versions];
  const sorted = [...candidates].sort((first, second) => compareRecency(second, first));
  return {
    current: sorted[0]!,
    hasConflict: sorted.length > 1,
    losingLeaves: sorted.slice(1),
  };
}
