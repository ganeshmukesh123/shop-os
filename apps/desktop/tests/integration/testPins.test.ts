import { CommandGuard } from "../../src/main/ipc/guard";
import { createTestDb } from "../helpers/testDb";
it("keeps disposable PINs readable only in test mode and verifies exact digits", async () => {
  const { db, ctx, sqlite } = createTestDb();
  try {
    const guard = new CommandGuard(db, ctx, true);
    const { user } = await guard.ownerAccess.setupOwner({ name: "Test", pin: "0123" });
    expect(sqlite.prepare("select pin_hash from app_user").get()).toEqual({ pin_hash: "0123" });
    await expect(guard.session.signIn(user.id, "9999")).rejects.toMatchObject({
      code: "WRONG_PIN",
    });
    await expect(new CommandGuard(db, ctx).session.signIn(user.id, "0123")).rejects.toMatchObject({
      code: "WRONG_PIN",
    });
    await guard.session.signIn(user.id, "0123");
    for (const command of [
      "backup.run",
      "backup.planRestore",
      "backup.restore",
      "system.pickBackupFile",
    ])
      expect(() => guard.authorize(command)).toThrowError(
        expect.objectContaining({ code: "PERMISSION_DENIED" }),
      );
    await expect(guard.userAdmin.resetPin(user.id, "bad")).rejects.toMatchObject({
      code: "INVALID_PIN",
    });
    await guard.userAdmin.resetPin(user.id, "0042");
    expect(sqlite.prepare("select pin_hash from app_user").get()).toEqual({ pin_hash: "0042" });
    await new CommandGuard(db, ctx, true).session.signIn(user.id, "0042");
  } finally {
    sqlite.close();
  }
});
