import { buildHandlersFixture } from "../helpers/handlersFixture";
it("sets up once and audits failed attempts, sign-in, lock, switch, and sign-out", async () => {
  const { handlers, testDb } = buildHandlersFixture();
  const { sqlite } = testDb;
  expect(await handlers["session.current"]({})).toMatchObject({
    ok: true,
    data: { needsSetup: true },
  });
  const input = { name: "Owner", pin: "0421" };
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
    "user.switch",
    "user.sign_out",
  ]);
  const recovered = await handlers["session.recoverOwner"]({
    recoveryCode: created.data.recoveryCode,
    newPin: "8899",
  });
  expect(recovered).toMatchObject({ ok: true });
  sqlite.close();
});
