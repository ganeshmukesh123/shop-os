import { createTestDb } from "../../../../tests/helpers/testDb";
import { AuditService } from "./AuditService";
import { scheduleAudit } from "./scheduleAudit";

function fixture() {
  const { db, sqlite, ctx } = createTestDb();
  let time = 1000000;
  const audit = new AuditService(db, ctx, () => time);
  const record = () =>
    db.transaction((tx) => audit.record(tx, { action: "pin.failed", userId: null }));
  return {
    db,
    sqlite,
    audit,
    record,
    setTime: (now: number) => {
      time = now;
    },
  };
}
it("rolls back with the caller and serializes simultaneous attempts", async () => {
  const { db, sqlite, audit, record } = fixture();
  expect(() =>
    db.transaction((tx) => {
      audit.record(tx, { action: "pin.failed", userId: null });
      throw new Error("rollback");
    }),
  ).toThrow("rollback");
  await Promise.all(Array.from({ length: 8 }, () => Promise.resolve().then(record)));
  expect(sqlite.prepare("select seq from audit_log order by seq").pluck().all()).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8,
  ]);
  expect(await audit.verify()).toBeNull();
  sqlite.close();
});
it("flags a clock regression over ten minutes and detects changed records without duplicate alerts", async () => {
  const { sqlite, audit, record, setTime } = fixture();
  record();
  setTime(400000);
  record();
  expect(sqlite.prepare("select count(*) from exception_event").pluck().get()).toBe(0);
  setTime(1100000);
  record();
  setTime(499999);
  record();
  sqlite.exec(
    "drop trigger audit_log_guard_update;update audit_log set reason='changed' where seq=2",
  );
  expect(await audit.verify()).toMatchObject({ seq: 2 });
  await audit.verify();
  expect(sqlite.prepare("select kind from exception_event order by kind").pluck().all()).toEqual([
    "audit_chain",
    "audit_clock",
  ]);
  sqlite.close();
});
it("verifies startup and two local nights then stops", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 29, 12));
    const scan = vi.fn(async () => null);
    const stop = scheduleAudit(scan);
    await vi.advanceTimersByTimeAsync(1);
    expect(scan).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(48 * 3600000);
    expect(scan).toHaveBeenCalledTimes(3);
    stop();
    await vi.advanceTimersByTimeAsync(24 * 3600000);
    expect(scan).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

it("carries the previous hash across background scan pages", async () => {
  const { sqlite, audit, record } = fixture();
  for (let index = 0; index < 257; index++) record();
  expect(await audit.verify()).toBeNull();
  sqlite.exec(
    "drop trigger audit_log_guard_update; update audit_log set prev_hash=printf('%064d',0) where seq=257",
  );
  expect(await audit.verify()).toMatchObject({ seq: 257 });
  sqlite.close();
});
