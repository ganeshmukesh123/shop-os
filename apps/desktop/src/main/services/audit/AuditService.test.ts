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

it("alerts for every damaged device in stable order", async () => {
  const { sqlite, audit, record } = fixture();
  record();
  sqlite.exec(`insert into device(id,business_id,shop_id,created_at,updated_at,counter_code,label)
select 'second',business_id,shop_id,0,0,'C2','Second' from device;
insert into audit_log(id,business_id,shop_id,created_at,updated_at,device_id,seq,action,device_time,prev_hash,row_hash)
select 'bad',business_id,shop_id,0,0,'second',1,action,device_time,prev_hash,row_hash from audit_log;
drop trigger audit_log_guard_update;
update audit_log set reason='changed';`);
  const first = sqlite.prepare("select id from device order by id limit 1").pluck().get();
  expect(await audit.verify()).toEqual({ deviceId: first, seq: 1 });
  await audit.verify();
  expect(
    sqlite.prepare("select count(*) from exception_event where kind='audit_chain'").pluck().get(),
  ).toBe(2);
  sqlite.close();
});
it("reports a safe database error code and retries", async () => {
  vi.useFakeTimers();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const scan = vi
    .fn()
    .mockRejectedValueOnce(Object.assign(new Error("private"), { code: "SQLITE_BUSY" }))
    .mockResolvedValue(null);
  const stop = scheduleAudit(scan);
  try {
    await vi.advanceTimersByTimeAsync(1);
    expect(log).toHaveBeenCalledWith("Audit verification failed to run.", "SQLITE_BUSY");
    await vi.advanceTimersByTimeAsync(86400000);
    expect(scan.mock.calls.length).toBeGreaterThan(1);
  } finally {
    stop();
    log.mockRestore();
    vi.useRealTimers();
  }
});
