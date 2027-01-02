/** Extracts only the keys whose serialized value changed between before and after objects. */
export function diffChangedFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): { beforeJson: string | null; afterJson: string | null } {
  const beforeDiff: Record<string, unknown> = {};
  const afterDiff: Record<string, unknown> = {};
  const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of allKeys) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      beforeDiff[key] = before[key];
      afterDiff[key] = after[key];
    }
  }
  const hasChanges = Object.keys(afterDiff).length > 0;
  return {
    beforeJson: hasChanges ? JSON.stringify(beforeDiff) : null,
    afterJson: hasChanges ? JSON.stringify(afterDiff) : null,
  };
}
