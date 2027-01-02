import { CommandGuard } from "../../src/main/ipc/guard";
import { createTestDb } from "../helpers/testDb";
import { COMMAND_NAMES } from "@shopos/core";
import { buildHandlersFixture } from "../helpers/handlersFixture";
import { COMMAND_POLICY, SESSION_POLICY, checkSession, policyFor } from "../../src/main/ipc/guard";
import { hashPin } from "../../src/main/session/pinHasher";

it("requires an explicit policy for every registered command and rejects unknown names", () => {
  expect(Object.keys(COMMAND_POLICY).sort()).toEqual([...COMMAND_NAMES].sort());
  expect(() => policyFor("future.command")).toThrow();
  expect(() => policyFor("constructor")).toThrow();
});
it.each([
  "session.setupOwner",
  "session.signIn",
  "session.switchUser",
  "session.recoverOwner",
  "session.current",
  "session.lock",
  "session.signOut",
] as const)("allows %s while locked or signed out", (name) => {
  expect(() => checkSession(policyFor(name), { isLocked: false })).not.toThrow();
  expect(() =>
    checkSession(SESSION_POLICY[name], { isLocked: true, user: { id: "owner" } }),
  ).not.toThrow();
});
it("requires a signed-in unlocked session for touch", () => {
  expect(() => checkSession(policyFor("session.touch"), { isLocked: false })).toThrowError(
    expect.objectContaining({ code: "NOT_SIGNED_IN" }),
  );
  expect(() =>
    checkSession(SESSION_POLICY["session.touch"], { user: { id: "owner" }, isLocked: true }),
  ).toThrowError(expect.objectContaining({ code: "SESSION_LOCKED" }));
});
it("blocks export before opening a dialog and reads current grants for every call", async () => {
  const { services, handlers, testDb, shellCalls } = buildHandlersFixture();
  const { sqlite } = testDb;
  const hash = await hashPin("1234");
  sqlite
    .prepare(
      `insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
 select code,business_id,shop_id,0,0,label,id,? from app_role where code='counter'`,
    )
    .run(hash);
  expect(await handlers["items.list"]({ limit: 10, offset: 0 })).toMatchObject({
    code: "NOT_SIGNED_IN",
  });
  await services.guard.session.signIn("counter", "1234");
  expect(await handlers["labels.exportPdf"]({})).toMatchObject({ code: "PERMISSION_DENIED" });
  expect(await handlers["system.pickPdfPath"]({ defaultName: "bill.pdf" })).toMatchObject({
    ok: true,
  });
  expect(shellCalls.pickedPdfNames).toEqual(["bill.pdf"]);
  expect(await handlers["bills.cancel"]({})).toMatchObject({ code: "APPROVAL_REQUIRED" });
  expect(await handlers["bills.cancel"]({ approvalId: "fake" })).toMatchObject({
    code: "APPROVAL_REQUIRED",
  });
  expect(await handlers["items.list"]({ limit: 10, offset: 0 })).toMatchObject({ ok: true });
  sqlite.exec("update role_permission set mode='deny' where permission='bill.create'");
  expect(await handlers["bills.save"]({})).toMatchObject({ code: "PERMISSION_DENIED" });
  expect(await handlers["system.pickPdfPath"]({ defaultName: "denied.pdf" })).toMatchObject({
    code: "PERMISSION_DENIED",
  });
  expect(shellCalls.pickedPdfNames).toEqual(["bill.pdf"]);
  services.guard.session.lock();
  expect(await handlers["items.list"]({ limit: 10, offset: 0 })).toMatchObject({
    code: "SESSION_LOCKED",
  });
  sqlite.close();
});

it("requires first-owner setup before any business command", () => {
  const { sqlite, db, ctx } = createTestDb();
  const guard = new CommandGuard(db, ctx);
  expect(() => guard.authorize("bills.save")).toThrowError(
    expect.objectContaining({ code: "NOT_SIGNED_IN" }),
  );
  expect(() => guard.authorize("session.setupOwner")).not.toThrow();
  sqlite.close();
});
it("checks changed prices, account reads and stored adjustment values", async () => {
  const {
    services,
    testDb: { sqlite },
  } = buildHandlersFixture();
  const { item } = services.inventory.createItem({
    name: "Guard bolt",
    unit: "pcs",
    pricePaise: 100,
    openingQtyMilli: 2000,
  });
  const hash = await hashPin("1234");
  sqlite
    .prepare(
      "insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash) select code,business_id,shop_id,0,0,label,id,? from app_role where code='manager'",
    )
    .run(hash);
  sqlite.exec("update role_permission set mode='deny' where permission='price.edit'");
  const guard = services.guard;
  await guard.session.signIn("manager", "1234");
  const id = item.id;
  const denied = expect.objectContaining({ code: "PERMISSION_DENIED" });
  expect(() => guard.authorize("items.update", { id, pricePaise: 101 })).toThrowError(denied);
  guard.authorize("items.update", { id, pricePaise: 100 });
  expect(() => guard.authorize("variants.update", { id, purchasePricePaise: 12 })).toThrowError(
    denied,
  );
  expect(() =>
    guard.authorize("families.saveEdit", {
      familyId: id,
      itemChanges: [{ variantId: id, pricePaise: 12 }],
    }),
  ).toThrowError(denied);
  const adjust = (quantityMilli: number) =>
    guard.authorize("stock.adjust", { itemId: id, mode: "set", quantityMilli, note: "count" });
  const approval = expect.objectContaining({ code: "APPROVAL_REQUIRED" });
  expect(() => adjust(1000)).toThrowError(approval);
  sqlite.prepare("update item_variant set purchase_price_paise=50 where id=?").run(id);
  sqlite.exec(
    "update role_permission set threshold_paise=50 where permission='stock.adjust' and mode='allow'",
  );
  adjust(1000);
  expect(() => adjust(0)).toThrowError(approval);
  sqlite.exec(
    "update app_user set role_id=(select id from app_role where code='accountant') where id='manager'",
  );
  for (const name of ["bills.get", "bills.list", "bills.gaps"]) guard.authorize(name);
  expect(() => guard.authorize("bills.save")).toThrowError(denied);
  sqlite.close();
});
