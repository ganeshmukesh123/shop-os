import { buildHandlersFixture } from "../helpers/handlersFixture";
it("sets up once and audits failed attempts, sign-in, lock, switch, and sign-out", async () => {
  const { handlers, testDb } = buildHandlersFixture();
  const { sqlite } = testDb;
  expect(await handlers["session.current"]({})).toMatchObject({
    ok: true,
    data: { needsSetup: true },
  });
  const input = { name: "Owner", pin: "0421" };
  expect(await handlers["session.setupOwner"]({ ...input, pin: "12" })).toMatchObject({
    code: "INVALID_PIN",
  });
  expect(
    await handlers["session.recoverOwner"]({ recoveryCode: "unused", newPin: "12" }),
  ).toMatchObject({ code: "INVALID_PIN" });
  const created = await handlers["session.setupOwner"](input);
  if (!created.ok) throw new Error(created.message);
  const credentials = { userId: created.data.user.id, pin: input.pin };
  expect(await handlers["session.setupOwner"](input)).toMatchObject({ code: "ALREADY_SET_UP" });
  expect(await handlers["items.list"]({})).toMatchObject({ code: "NOT_SIGNED_IN" });
  expect(await handlers["session.signIn"]({ ...credentials, pin: "0000" })).toMatchObject({
    code: "WRONG_PIN",
  });
  expect(await handlers["session.signIn"](credentials)).toMatchObject({
    ok: true,
    data: { role: "owner" },
  });
  expect(await handlers["session.current"]({})).toMatchObject({
    ok: true,
    data: { user: { role: "owner" }, permissions: expect.arrayContaining(["users.manage"]) },
  });
  expect(await handlers["session.touch"]({})).toMatchObject({ ok: true });
  expect(await handlers["bills.cancel"]({})).toMatchObject({ code: "APPROVAL_REQUIRED" });
  expect(await handlers["stock.adjust"]({})).toMatchObject({ code: "APPROVAL_REQUIRED" });
  await handlers["session.lock"]({});
  expect(await handlers["session.touch"]({})).toMatchObject({ code: "SESSION_LOCKED" });
  expect(await handlers["session.switchUser"](credentials)).toMatchObject({ ok: true });
  await handlers["session.signOut"]({});
  const state = await handlers["session.current"]({});
  expect(state).toMatchObject({ data: { needsSetup: false, accounts: [{ name: "Owner" }] } });
  expect(JSON.stringify(state)).not.toContain("pinHash");
  expect(sqlite.prepare("select action from audit_log order by seq").pluck().all()).toEqual([
    "owner.setup",
    "pin.failed",
    "user.sign_in",
    "session.lock",
    "user.sign_in",
    "user.sign_out",
  ]);
  const recovered = await handlers["session.recoverOwner"]({
    recoveryCode: created.data.recoveryCode,
    newPin: "8899",
  });
  expect(recovered).toMatchObject({ ok: true });
  sqlite.close();
});

it("records both switch identities and rolls back recovery on a failed sign-out audit", async () => {
  const {
    handlers,
    testDb: { sqlite },
  } = buildHandlersFixture();
  const setup = await handlers["session.setupOwner"]({ name: "Owner", pin: "1234" });
  if (!setup.ok) throw new Error(setup.message);
  const userId = setup.data.user.id;
  sqlite.exec(`insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
select 'other',business_id,shop_id,0,0,'Other',role_id,pin_hash from app_user`);
  await handlers["session.signIn"]({ userId, pin: "1234" });
  await handlers["session.switchUser"]({ userId: "other", pin: "1234" });
  expect(
    sqlite.prepare("select before_json,after_json from audit_log where action='user.switch'").get(),
  ).toEqual({
    before_json: JSON.stringify({ userId }),
    after_json: JSON.stringify({ userId: "other" }),
  });
  sqlite.exec(
    "create trigger fail_logout before insert on audit_log when new.action='user.sign_out' begin select raise(abort,'rollback'); end",
  );
  const recovery = { recoveryCode: setup.data.recoveryCode, newPin: "5678" };
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(await handlers["session.recoverOwner"](recovery)).toMatchObject({ code: "INTERNAL" });
  } finally {
    log.mockRestore();
  }
  expect(await handlers["session.current"]({})).toMatchObject({ data: { user: { id: "other" } } });
  sqlite.exec("drop trigger fail_logout");
  expect(await handlers["session.recoverOwner"](recovery)).toMatchObject({
    ok: true,
    data: { newRecoveryCode: expect.any(String) },
  });
  expect(
    sqlite.prepare("select count(*) from audit_log where action='user.sign_out'").pluck().get(),
  ).toBe(1);
  sqlite.close();
}, 30000);
