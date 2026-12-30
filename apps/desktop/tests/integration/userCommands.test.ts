import { buildHandlersFixture } from "../helpers/handlersFixture";
it("provisions a replacement owner on a populated shop and keeps the original account and history", async () => {
  const { handlers, testDb } = buildHandlersFixture();
  const created = await handlers["session.setupOwner"]({ name: "First", pin: "1256" });
  if (!created.ok) throw new Error(created.message);
  const original = created.data.user.id;
  await handlers["session.signIn"]({ userId: original, pin: "1256" });
  const history = testDb.sqlite.prepare("select * from audit_log order by seq").all();
  const replacement = await handlers["users.save"]({ name: "Second", role: "owner", pin: "4321" });
  if (!replacement.ok) throw new Error(replacement.message);
  const id = replacement.data.user.id;
  expect(await handlers["users.save"]({ id, name: "Backup", role: "owner" })).toMatchObject({
    ok: true,
  });
  expect(await handlers["users.resetPin"]({ id, pin: "6543" })).toMatchObject({ ok: true });
  expect(await handlers["session.switchUser"]({ userId: id, pin: "6543" })).toMatchObject({
    ok: true,
  });
  expect(await handlers["users.setActive"]({ id: original, active: false })).toMatchObject({
    ok: true,
  });
  const directory = await handlers["users.list"]({});
  expect(directory).toMatchObject({
    data: {
      users: [
        { id, name: "Backup", isActive: true },
        { id: original, isActive: false },
      ],
    },
  });
  expect(JSON.stringify(directory)).not.toMatch(/pin|hash|6543/i);
  expect(
    testDb.sqlite.prepare("select * from audit_log order by seq").all().slice(0, history.length),
  ).toEqual(history);
  testDb.sqlite.close();
}, 20000);
