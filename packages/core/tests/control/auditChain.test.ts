import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { canonicalJson, hashAuditRow, verifyAuditChain } from "../../src/control/auditChain";

const sha256 = (message: string) => createHash("sha256").update(message).digest("hex");
const genesis = "0".repeat(64);
function sign(deviceId: string, seq: number, prevHash = genesis) {
  const row = {
    deviceId,
    seq,
    action: "bill.cancel",
    entityId: "bill1",
    entityType: "bill",
    userId: "owner",
    deviceTime: 100,
    serverTime: null,
    beforeJson: null,
    afterJson: '{"cancelled":true}',
    reason: "duplicate",
  };
  return { ...row, prevHash, rowHash: hashAuditRow(prevHash, row, sha256) };
}
const first = sign("counter", 1);
const second = sign("counter", 2, first.rowHash);
const third = sign("counter", 3, second.rowHash);
it("sorts keys at every depth, preserving array order and numeric-looking keys", () => {
  expect(canonicalJson({ last: [{ beta: 2, alpha: 1 }, null], "2": true, "10": false })).toBe(
    '{"10":false,"2":true,"last":[{"alpha":1,"beta":2},null]}',
  );
});
it("hashes the previous link followed by exactly the canonical payload", () => {
  const { prevHash, rowHash, ...payload } = first;
  expect(prevHash).toBe(genesis);
  expect(rowHash).toBe(sha256(genesis + canonicalJson(payload)));
});
it("tracks separate device sequences and accepts an intact prefix", () => {
  expect(verifyAuditChain([first, sign("store", 1), second], sha256)).toBeNull();
  expect(verifyAuditChain([first], sha256)).toBeNull();
});
it.each(Object.keys(second).filter((field) => field !== "deviceId" && field !== "serverTime"))(
  "detects a changed %s on the second row",
  (field) => {
    const changed = { ...second, [field]: "changed" };
    expect(verifyAuditChain([first, changed, third], sha256)).toEqual({
      deviceId: changed.deviceId,
      seq: 2,
    });
  },
);
it("identifies the missing sequence", () => {
  expect(verifyAuditChain([first, third], sha256)).toEqual({ deviceId: "counter", seq: 2 });
});
it("rejects a correctly hashed row with a foreign link", () => {
  expect(verifyAuditChain([first, sign("counter", 2)], sha256)).toEqual({
    deviceId: "counter",
    seq: 2,
  });
});
it("rejects a row moved to another device", () => {
  expect(verifyAuditChain([{ ...first, deviceId: "other" }], sha256)).toEqual({
    deviceId: "other",
    seq: 1,
  });
});

it("ignores database columns and server receipt time", () => {
  const stored = { ...first, id: "row", shopId: "s", businessId: "b", serverTime: 200 };
  expect(hashAuditRow(genesis, stored, sha256)).toBe(first.rowHash);
  expect(verifyAuditChain([stored, second], sha256)).toBeNull();
});
