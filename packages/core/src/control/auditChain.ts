type Sha256 = (message: string) => string;
type JsonValue = null | boolean | string | number | JsonValue[] | { [key: string]: JsonValue };
export type AuditPayload = {
  deviceId: string;
  seq: number;
  action: string;
  entityId: string | null;
  entityType: string | null;
  userId: string | null;
  deviceTime: number;
  serverTime: number | null;
  beforeJson: string | null;
  afterJson: string | null;
  reason: string | null;
};
export type AuditRow = AuditPayload & { prevHash: string; rowHash: string };

const GENESIS = "0".repeat(64);

export function canonicalJson(value: JsonValue): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const fields = Object.entries(value).sort(([left], [right]) =>
    left < right ? -1 : Number(left > right),
  );
  return (
    "{" +
    fields.map(([key, entry]) => JSON.stringify(key) + ":" + canonicalJson(entry)).join(",") +
    "}"
  );
}

export function hashAuditRow(prevHash: string, row: AuditPayload, sha256: Sha256): string {
  // Preserve the original offline byte format even when sync adds receipt metadata.
  const {
    deviceId,
    seq,
    action,
    entityId,
    entityType,
    userId,
    deviceTime,
    beforeJson,
    afterJson,
    reason,
  } = row;
  return sha256(
    prevHash +
      canonicalJson({
        deviceId,
        seq,
        action,
        entityId,
        entityType,
        userId,
        deviceTime,
        serverTime: null,
        beforeJson,
        afterJson,
        reason,
      }),
  );
}

// Stream in ascending sequence per device. A trusted external head is needed to detect truncation.
export function verifyAuditChain(rows: Iterable<AuditRow>, sha256: Sha256) {
  const heads = new Map<string, AuditRow>();
  for (const row of rows) {
    const { prevHash, rowHash, ...payload } = row;
    const previous = heads.get(row.deviceId);
    const seq = (previous?.seq ?? 0) + 1;
    if (
      row.seq !== seq ||
      prevHash !== (previous?.rowHash ?? GENESIS) ||
      rowHash !== hashAuditRow(prevHash, payload, sha256)
    ) {
      return { deviceId: row.deviceId, seq };
    }
    heads.set(row.deviceId, row);
  }
  return null;
}
