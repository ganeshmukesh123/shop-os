import { createTestDb } from "../../../tests/helpers/testDb";
import { SessionRepository } from "../repositories/SessionRepository";
import { SessionManager } from "./SessionManager";
import { hashPin, verifyPin } from "./pinHasher";

function fixture() {
  const { sqlite, db, ctx } = createTestDb();
  sqlite.exec(`insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
 select code,business_id,shop_id,0,0,label,id,'fixture' from app_role`);
  let now = 1000;
  const store = new SessionRepository(db, ctx);
  const manager = () =>
    new SessionManager(
      store,
      () => now,
      async (pin) => pin === "0123",
    );
  return {
    sqlite,
    session: manager(),
    manager,
    advance: (ms: number) => {
      now += ms;
    },
  };
}
it("salts PINs, preserves leading zeros and rejects bad formats and parameters", async () => {
  const hash = await hashPin("0123");
  expect(hash).toMatch(/^scrypt\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{64}$/);
  expect(await hashPin("0123")).not.toBe(hash);
  expect(await verifyPin("0123", hash)).toBe(true);
  expect(await verifyPin("0124", hash)).toBe(false);
  expect(await verifyPin("0123", hash.replace("131072", "1"))).toBe(false);
  await expect(hashPin("12")).rejects.toMatchObject({ code: "INVALID_PIN" });
});
it("extends activity until the exact idle boundary and never unlocks on touch", async () => {
  const { sqlite, session, advance } = fixture();
  sqlite.exec("update shop_profile set idle_lock_minutes=1");
  await session.signIn("counter", "0123");
  advance(59000);
  expect(session.touch()).toEqual({ lockAtMs: 120000 });
  advance(59999);
  expect(session.current().isLocked).toBe(false);
  advance(1);
  expect(() => session.touch()).toThrowError(expect.objectContaining({ code: "SESSION_LOCKED" }));
  expect(session.current().isLocked).toBe(true);
  sqlite.close();
});
it("persists lockouts across restarts, doubles after retry and resets on success", async () => {
  const { sqlite, session, manager, advance } = fixture();
  for (const attemptsLeft of [4, 3, 2, 1]) {
    await expect(session.signIn("owner", "1111")).rejects.toMatchObject({
      code: "WRONG_PIN",
      details: { attemptsLeft },
    });
  }
  await expect(session.signIn("owner", "1111")).rejects.toMatchObject({
    code: "USER_LOCKED",
    details: { until: 31000 },
  });
  const restarted = manager();
  await expect(restarted.signIn("owner", "0123")).rejects.toMatchObject({ code: "USER_LOCKED" });
  advance(30000);
  await expect(restarted.signIn("owner", "1111")).rejects.toMatchObject({
    details: { until: 91000 },
  });
  advance(60000);
  await restarted.signIn("owner", "0123");
  expect(
    sqlite.prepare("select failed_pin_count,locked_until from app_user where id='owner'").get(),
  ).toEqual({ failed_pin_count: 0, locked_until: null });
  sqlite.close();
});
it("keeps the previous session locked after failed switching and clears it on sign-out", async () => {
  const { sqlite, session } = fixture();
  await session.signIn("counter", "0123");
  session.lock();
  await expect(session.switchUser("owner", "9999")).rejects.toMatchObject({ code: "WRONG_PIN" });
  expect(session.current()).toEqual({
    user: { id: "counter", name: "Counter", role: "counter" },
    isLocked: true,
  });
  await session.switchUser("owner", "0123");
  expect(session.current()).toEqual({
    user: { id: "owner", name: "Owner", role: "owner" },
    isLocked: false,
  });
  session.signOut();
  expect(session.current()).toEqual({ isLocked: false });
  sqlite.close();
});
it("refuses inactive users and invalidates a pending PIN check on sign-out", async () => {
  const { sqlite, session } = fixture();
  sqlite.exec("update app_user set is_active=0 where id='owner'");
  await expect(session.signIn("owner", "0123")).rejects.toMatchObject({ code: "USER_INACTIVE" });
  const pending = session.signIn("counter", "0123");
  session.signOut();
  await expect(pending).rejects.toMatchObject({ code: "NOT_SIGNED_IN" });
  expect(session.current().user).toBeUndefined();
  sqlite.close();
});
it("signs in against a real stored credential without returning secrets", async () => {
  const { sqlite, db, ctx } = createTestDb();
  const hash = await hashPin("0123");
  sqlite
    .prepare(
      `insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
 select code,business_id,shop_id,0,0,label,id,? from app_role where code='owner'`,
    )
    .run(hash);
  const session = new SessionManager(new SessionRepository(db, ctx));
  const started = performance.now();
  const user = await session.signIn("owner", "0123");
  process.stdout.write(`Local PIN sign-in (ms) ${Math.round(performance.now() - started)}\n`);
  expect(user).toEqual({ id: "owner", name: "Owner", role: "owner" });
  sqlite.close();
});

it("refreshes the account and ends inactive sessions", async () => {
  const { sqlite, session } = fixture();
  const signing = session.signIn("counter", "0123");
  await expect(session.signIn("owner", "0123")).rejects.toMatchObject({ code: "AUTH_BUSY" });
  await signing;
  sqlite.exec(
    "update app_user set name='Updated',role_id=(select id from app_role where code='manager') where id='counter'",
  );
  expect(session.current().user).toMatchObject({ name: "Updated", role: "manager" });
  sqlite.exec("update app_user set is_active=0 where id='counter'");
  expect(() => session.touch()).toThrowError(expect.objectContaining({ code: "NOT_SIGNED_IN" }));
  expect(session.current().user).toBeUndefined();
  sqlite.close();
});
