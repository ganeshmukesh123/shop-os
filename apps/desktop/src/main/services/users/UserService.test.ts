import { createTestDb } from "../../../../tests/helpers/testDb";
import { AuditService } from "../audit/AuditService";
import { SessionManager } from "../../session/SessionManager";
import { SessionRepository } from "../../repositories/SessionRepository";
import { UserService } from "./UserService";

async function fixture(actor = "owner") {
  const { db, ctx, sqlite } = createTestDb();
  sqlite.exec(`insert into app_user(id,business_id,shop_id,created_at,updated_at,name,role_id,pin_hash)
select code,business_id,shop_id,0,0,label,id,'fixture' from app_role`);
  const session = new SessionManager(
    new SessionRepository(db, ctx),
    () => 100,
    async () => true,
  );
  await session.signIn(actor, "1234");
  const users = new UserService(db, ctx, session, { audit: new AuditService(db, ctx) });
  return { sqlite, users, session };
}
it("protects the last active owner and allows a signed-in owner to provision a replacement", async () => {
  const { users, sqlite } = await fixture();
  expect(() => users.setActive("owner", false)).toThrowError(
    expect.objectContaining({ code: "LAST_OWNER" }),
  );
  const replacement = await users.create({ name: "Backup owner", role: "owner", pin: "0123" });
  expect(replacement.isActive).toBe(true);
  expect(replacement).not.toHaveProperty("pinHash");
  users.setActive("owner", false);
  expect(() => users.setActive("counter", false)).toThrowError(
    expect.objectContaining({ code: "NOT_SIGNED_IN" }),
  );
  const history = sqlite.prepare("select action,after_json from audit_log order by seq").all();
  expect(history).toHaveLength(2);
  expect(JSON.stringify(history)).not.toContain("pinHash");
  sqlite.close();
});
it("rejects manager administration and a stale owner session", async () => {
  const { users, sqlite } = await fixture("manager");
  await expect(users.create({ name: "Other", role: "owner", pin: "1234" })).rejects.toMatchObject({
    code: "PERMISSION_DENIED",
  });
  expect(() => users.setActive("counter", false)).toThrow();
  sqlite.close();
});
const change = { roleCode: "counter", permission: "bill.create", mode: "deny" } as const;
it("records both sides of a permission edit once and refuses unknown keys", async () => {
  const { users, sqlite, session } = await fixture();
  users.setPermission(change);
  users.setPermission(change);
  expect(sqlite.prepare("select before_json,after_json from audit_log").all()).toEqual([
    {
      before_json: '{"mode":"allow","thresholdPaise":null}',
      after_json: '{"mode":"deny","thresholdPaise":null}',
    },
  ]);
  expect(() => users.setPermission({ ...change, permission: "fake" })).toThrowError(
    expect.objectContaining({ code: "UNKNOWN_PERMISSION" }),
  );
  session.lock();
  expect(() => users.setPermission(change)).toThrowError(
    expect.objectContaining({ code: "SESSION_LOCKED" }),
  );
  sqlite.close();
});
it("rolls the permission edit back when the audit insert fails", async () => {
  const { users, sqlite } = await fixture();
  sqlite.exec(
    "create trigger reject_audit before insert on audit_log begin select raise(abort,'test rollback'); end",
  );
  expect(() => users.setPermission(change)).toThrow(/test rollback/);
  expect(
    sqlite
      .prepare(
        "select mode from role_permission join app_role on app_role.id=role_id where code='counter' and permission='bill.create'",
      )
      .pluck()
      .get(),
  ).toBe("allow");
  sqlite.close();
});
it("validates account targets and treats repeated activation as a no-op", async () => {
  const { users, sqlite, session } = await fixture();
  await expect(users.create({ name: " ", role: "counter", pin: "1234" })).rejects.toMatchObject({
    code: "INVALID_FIELD",
  });
  expect(() => users.setActive("missing", true)).toThrowError(
    expect.objectContaining({ code: "INVALID_FIELD" }),
  );
  users.setActive("manager", false);
  users.setActive("manager", false);
  users.setActive("manager", true);
  expect(sqlite.prepare("select count(*) from audit_log").pluck().get()).toBe(2);
  session.signOut();
  expect(() => users.setActive("manager", false)).toThrowError(
    expect.objectContaining({ code: "NOT_SIGNED_IN" }),
  );
  sqlite.close();
});
it("aborts account creation if the session ends while hashing", async () => {
  const { users, sqlite, session } = await fixture();
  const pending = users.create({ name: "Staff", role: "counter", pin: "1234" });
  session.signOut();
  await expect(pending).rejects.toMatchObject({ code: "NOT_SIGNED_IN" });
  expect(sqlite.prepare("select count(*) from app_user").pluck().get()).toBe(5);
  sqlite.close();
});
it("updates a stock threshold without accepting fractional paise", async () => {
  const { users, sqlite } = await fixture();
  const edit = { roleCode: "manager", permission: "stock.adjust", mode: "allow" } as const;
  expect(() => users.setPermission({ ...edit, thresholdPaise: 0.5 })).toThrowError(
    expect.objectContaining({ code: "INVALID_FIELD" }),
  );
  users.setPermission({ ...edit, thresholdPaise: 10000 });
  expect(
    sqlite
      .prepare(
        "select threshold_paise from role_permission where permission='stock.adjust' and mode='allow'",
      )
      .pluck()
      .get(),
  ).toBe(10000);
  sqlite.close();
});
it("lists safe profiles, edits roles and protects the last owner", async () => {
  const { users, sqlite } = await fixture();
  expect(users.list()).toHaveLength(5);
  expect(JSON.stringify(users.list())).not.toContain("fixture");
  expect(() => users.edit("owner", "First", "manager")).toThrowError(
    expect.objectContaining({ code: "LAST_OWNER" }),
  );
  expect(() => users.edit("missing", "First", "owner")).toThrow();
  expect(users.edit("counter", " Staff ", "manager")).toMatchObject({
    name: "Staff",
    role: "manager",
  });
  expect(users.edit("counter", "Staff", "manager")).toMatchObject({ name: "Staff" });
  expect(sqlite.prepare("select action from audit_log").all()).toEqual([{ action: "user.update" }]);
  sqlite.close();
});
it("resets a PIN without logging credentials and clears failed attempts", async () => {
  const { users, sqlite } = await fixture();
  sqlite.exec("update app_user set failed_pin_count=3 where id='counter'");
  await users.resetPin("counter", "938175");
  expect(
    sqlite.prepare("select failed_pin_count,pin_hash from app_user where id='counter'").get(),
  ).toMatchObject({ failed_pin_count: 0, pin_hash: expect.stringMatching(/^scrypt/) });
  expect(
    JSON.stringify(sqlite.prepare("select before_json,after_json from audit_log").all()),
  ).not.toMatch(/938175|scrypt/);
  await expect(users.resetPin("unknown", "1256")).rejects.toMatchObject({ code: "INVALID_FIELD" });
  sqlite.close();
});
it("blocks non-owner directory access and credential resets", async () => {
  const { users, sqlite } = await fixture("manager");
  expect(() => users.list()).toThrow();
  await expect(users.resetPin("owner", "1256")).rejects.toMatchObject({
    code: "PERMISSION_DENIED",
  });
  sqlite.close();
});

it("protects administration and clears inapplicable thresholds", async () => {
  const { users, sqlite } = await fixture();
  for (const permission of ["users.manage", "settings.edit"]) {
    for (const mode of ["request", "deny"] as const)
      expect(() => users.setPermission({ roleCode: "owner", permission, mode })).toThrow();
    expect(() =>
      users.setPermission({ roleCode: "owner", permission, mode: "allow", thresholdPaise: 0 }),
    ).toThrow();
  }
  expect(() =>
    users.setPermission({ ...change, permission: "users.manage", mode: "allow" }),
  ).toThrow();
  const stock = { roleCode: "manager", permission: "stock.adjust" } as const;
  users.setPermission({ ...stock, mode: "allow", thresholdPaise: 100 });
  users.setPermission({ ...stock, mode: "request" });
  expect(
    sqlite
      .prepare("select count(*) from role_permission where threshold_paise is not null")
      .pluck()
      .get(),
  ).toBe(0);
  sqlite.close();
});

it("updates role discount limits with audit logging and rolls back on audit failure", async () => {
  const { users, sqlite } = await fixture();
  users.setDiscountLimits({ roleCode: "counter", discountLimitBp: 500, discountLimitPaise: 2500 });
  users.setDiscountLimits({ roleCode: "counter", discountLimitBp: 500, discountLimitPaise: 2500 });
  expect(sqlite.prepare("select action, before_json, after_json from audit_log").all()).toEqual([
    {
      action: "role.update_discount_limits",
      before_json: '{"discountLimitBp":300,"discountLimitPaise":null}',
      after_json: '{"discountLimitBp":500,"discountLimitPaise":2500}',
    },
  ]);
  expect(() =>
    users.setDiscountLimits({ roleCode: "counter", discountLimitBp: 10001 }),
  ).toThrowError(expect.objectContaining({ code: "INVALID_DISCOUNT" }));
  sqlite.exec(
    "create trigger reject_limit_audit before insert on audit_log begin select raise(abort,'limit rollback'); end",
  );
  expect(() => users.setDiscountLimits({ roleCode: "counter", discountLimitBp: null })).toThrow(
    /limit rollback/,
  );
  expect(
    sqlite.prepare("select discount_limit_bp from app_role where code='counter'").pluck().get(),
  ).toBe(500);
  sqlite.close();
});
