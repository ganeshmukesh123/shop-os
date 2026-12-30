import { createTestDb } from "../../../../tests/helpers/testDb";
import { SessionRepository } from "../../repositories/SessionRepository";
import { SessionManager } from "../../session/SessionManager";
import { AuditService } from "../audit/AuditService";
import { OwnerAccess } from "./OwnerAccess";

function fixture() {
  const { sqlite, db, ctx } = createTestDb();
  const session = new SessionManager(new SessionRepository(db, ctx));
  const access = new OwnerAccess(db, ctx, session, { audit: new AuditService(db, ctx) });
  return { sqlite, access, session };
}
const setup = { name: "Shop owner", pin: "0409" };
it("sets up once, rotates a one-use recovery code and requires a fresh sign-in", async () => {
  const { sqlite, access, session } = fixture();
  const { user, recoveryCode } = await access.setupOwner(setup);
  expect(recoveryCode).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){2}$/);
  await expect(access.setupOwner(setup)).rejects.toMatchObject({ code: "ALREADY_SET_UP" });
  await session.signIn(user.id, setup.pin);
  const { newRecoveryCode } = await access.recoverOwner(recoveryCode, "6789");
  expect(newRecoveryCode).not.toBe(recoveryCode);
  expect(session.current().user).toBeUndefined();
  await expect(access.recoverOwner(recoveryCode, "1234")).rejects.toMatchObject({
    code: "WRONG_RECOVERY_CODE",
  });
  await expect(session.signIn(user.id, setup.pin)).rejects.toMatchObject({ code: "WRONG_PIN" });
  await expect(session.signIn(user.id, "6789")).resolves.toMatchObject({ id: user.id });
  const stored = sqlite.prepare("select code_hash from owner_recovery").pluck().all();
  expect(stored).toHaveLength(2);
  expect(stored).toEqual([expect.stringMatching(/^scrypt\$/), expect.stringMatching(/^scrypt\$/)]);
  const journal = JSON.stringify(sqlite.prepare("select * from audit_log").all());
  expect(journal).not.toContain(recoveryCode);
  expect(journal).not.toContain(newRecoveryCode);
  sqlite.close();
});
it("locks recovery after five failures without disabling PIN login", async () => {
  const { sqlite, access, session } = fixture();
  const { user, recoveryCode } = await access.setupOwner(setup);
  for (let index = 0; index < 4; index++) {
    await expect(access.recoverOwner("wrong", "9999")).rejects.toMatchObject({
      code: "WRONG_RECOVERY_CODE",
    });
  }
  await expect(access.recoverOwner("wrong", "9999")).rejects.toMatchObject({ code: "USER_LOCKED" });
  await expect(access.recoverOwner(recoveryCode, "9999")).rejects.toMatchObject({
    code: "USER_LOCKED",
  });
  await expect(session.signIn(user.id, setup.pin)).resolves.toMatchObject({ id: user.id });
  sqlite.close();
});
it("retains the previous credentials if recovery audit insertion fails", async () => {
  const { sqlite, access, session } = fixture();
  const { user, recoveryCode } = await access.setupOwner(setup);
  sqlite.exec(
    "create trigger fail_recovery before insert on audit_log begin select raise(abort,'rollback'); end",
  );
  await expect(access.recoverOwner(recoveryCode, "1234")).rejects.toThrow("rollback");
  expect(sqlite.prepare("select used_at from owner_recovery").pluck().all()).toEqual([null]);
  sqlite.exec("drop trigger fail_recovery");
  await expect(session.signIn(user.id, setup.pin)).resolves.toMatchObject({ id: user.id });
  sqlite.close();
});
it("rejects invalid setup, missing accounts and invalid new PINs", async () => {
  const { sqlite, access } = fixture();
  await expect(access.setupOwner({ ...setup, name: " " })).rejects.toMatchObject({
    code: "INVALID_FIELD",
  });
  await expect(access.recoverOwner("invalid", "123")).rejects.toMatchObject({
    code: "INVALID_PIN",
  });
  await expect(access.recoverOwner("invalid", "1234")).rejects.toMatchObject({
    code: "WRONG_RECOVERY_CODE",
  });
  sqlite.close();
});
it("rejects concurrent attempts and rechecks account eligibility after verification", async () => {
  const { sqlite, access } = fixture();
  const { recoveryCode } = await access.setupOwner(setup);
  const pending = access.recoverOwner(recoveryCode, "5678");
  await expect(access.recoverOwner(recoveryCode, "4567")).rejects.toMatchObject({
    code: "USER_LOCKED",
  });
  sqlite.exec("update app_user set is_active=0");
  await expect(pending).rejects.toMatchObject({ code: "WRONG_RECOVERY_CODE" });
  sqlite.close();
});
