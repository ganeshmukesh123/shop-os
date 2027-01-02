import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { effectiveDiscountLimit } from "@shopos/core";
import { openDatabase } from "../../src/main/db/connection";
import { ensureSeed } from "../../src/main/db/seed";
import { BackupService, restoreBackup } from "../../src/main/services/BackupService";
import { BillingService } from "../../src/main/services/BillingService";
import { InventoryService } from "../../src/main/services/InventoryService";
import { createHandlers, type IServices, type IShell } from "../../src/main/ipc/handlers";
import { CommandGuard } from "../../src/main/ipc/guard";
import { buildHandlersFixture } from "../helpers/handlersFixture";

async function setupSignedInOwner() {
  const fixture = buildHandlersFixture();
  const created = await fixture.handlers["session.setupOwner"]({ name: "Owner", pin: "4826" });
  if (!created.ok) throw new Error(created.message);
  const signedIn = await fixture.handlers["session.signIn"]({
    userId: created.data.user.id,
    pin: "4826",
  });
  if (!signedIn.ok) throw new Error(signedIn.message);
  return { ...fixture, ownerId: created.data.user.id };
}

describe("role commands, discount limits and settings (T021, T022, T057)", () => {
  it("lists seeded roles, updates permissions and blocks non-owner administration", async () => {
    const { handlers, testDb } = await setupSignedInOwner();
    try {
      const listed = await handlers["roles.list"]({});
      expect(listed.ok).toBe(true);
      if (!listed.ok) return;
      expect(listed.data.roles.map((entry) => entry.role.code)).toEqual([
        "owner",
        "manager",
        "counter",
        "godown",
        "accountant",
      ]);
      const manager = listed.data.roles.find((entry) => entry.role.code === "manager")!;
      expect(manager.role.discountLimitBp).toBe(1000);
      expect(manager.role.discountLimitPaise).toBeNull();
      expect(manager.permissions).toHaveLength(20);

      const updated = await handlers["roles.setPermission"]({
        roleCode: "manager",
        permission: "item.edit",
        mode: "deny",
      });
      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      const updatedManager = updated.data.roles.find((entry) => entry.role.code === "manager")!;
      expect(
        updatedManager.permissions.find((grant) => grant.permission === "item.edit"),
      ).toMatchObject({ mode: "deny", thresholdPaise: null });

      expect(
        await handlers["roles.setPermission"]({
          roleCode: "manager",
          permission: "unknown.key",
          mode: "deny",
        }),
      ).toMatchObject({ ok: false, code: "UNKNOWN_PERMISSION" });

      const staff = await handlers["users.save"]({
        name: "Counter Staff",
        role: "counter",
        pin: "1357",
      });
      if (!staff.ok) throw new Error(staff.message);
      await handlers["session.switchUser"]({ userId: staff.data.user.id, pin: "1357" });
      expect(await handlers["roles.list"]({})).toMatchObject({
        ok: false,
        code: "PERMISSION_DENIED",
      });
      expect(
        await handlers["roles.setDiscountLimits"]({
          roleCode: "counter",
          discountLimitBp: 500,
        }),
      ).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);

  it("persists role and user discount limits, overrides and removal (FR-004, T057)", async () => {
    const { handlers, testDb } = await setupSignedInOwner();
    try {
      const roleUpdated = await handlers["roles.setDiscountLimits"]({
        roleCode: "counter",
        discountLimitBp: 1000,
        discountLimitPaise: null,
      });
      expect(roleUpdated.ok).toBe(true);

      const savedUser = await handlers["users.save"]({
        name: "Raju",
        role: "counter",
        pin: "2468",
        discountLimitBp: null,
        discountLimitPaise: 5000,
      });
      expect(savedUser.ok).toBe(true);
      if (!savedUser.ok) return;

      const reloadedRoles = await handlers["roles.list"]({});
      const reloadedUsers = await handlers["users.list"]({});
      if (!reloadedRoles.ok || !reloadedUsers.ok) throw new Error("Reload failed");

      const counterRole = reloadedRoles.data.roles.find((entry) => entry.role.code === "counter")!;
      const raju = reloadedUsers.data.users.find((entry) => entry.id === savedUser.data.user.id)!;
      expect(counterRole.role.discountLimitBp).toBe(1000);
      expect(counterRole.role.discountLimitPaise).toBeNull();
      expect(raju.discountLimitBp).toBeNull();
      expect(raju.discountLimitPaise).toBe(5000);

      // 10% role limit + ₹50 user limit on a ₹1,000 bill allows ₹50 and requires approval for ₹75.
      const billTotalPaise = 100_000;
      const effectiveWithOverride = effectiveDiscountLimit(
        { bp: counterRole.role.discountLimitBp, paise: counterRole.role.discountLimitPaise },
        { bp: raju.discountLimitBp, paise: raju.discountLimitPaise },
        billTotalPaise,
      );
      expect(effectiveWithOverride).toBe(5000);
      expect(5000 <= effectiveWithOverride!).toBe(true);
      expect(7500 <= effectiveWithOverride!).toBe(false);

      // Clear user override -> falls back to role's 10% (₹100).
      const cleared = await handlers["users.save"]({
        id: raju.id,
        name: raju.name,
        role: raju.role,
        discountLimitBp: null,
        discountLimitPaise: null,
      });
      expect(cleared.ok).toBe(true);
      if (!cleared.ok) return;
      expect(cleared.data.user.discountLimitPaise).toBeNull();

      const effectiveAfterClear = effectiveDiscountLimit(
        { bp: counterRole.role.discountLimitBp, paise: counterRole.role.discountLimitPaise },
        { bp: cleared.data.user.discountLimitBp, paise: cleared.data.user.discountLimitPaise },
        billTotalPaise,
      );
      expect(effectiveAfterClear).toBe(10_000);

      // Invalid limits rejected.
      expect(
        await handlers["roles.setDiscountLimits"]({
          roleCode: "counter",
          discountLimitBp: 10001,
        }),
      ).toMatchObject({ ok: false, code: "INVALID_FIELD" });
      expect(
        await handlers["roles.setDiscountLimits"]({
          roleCode: "counter",
          discountLimitPaise: -1,
        }),
      ).toMatchObject({ ok: false, code: "INVALID_FIELD" });
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);

  it("persists idleLockMinutes and managerDelegatedKinds through settings.update", async () => {
    const { handlers, testDb } = await setupSignedInOwner();
    try {
      const initial = await handlers["settings.get"]({});
      expect(initial.ok).toBe(true);
      if (!initial.ok) return;
      expect(initial.data.idleLockMinutes).toBe(5);
      expect(initial.data.managerDelegatedKinds).toEqual([]);

      const updated = await handlers["settings.update"]({
        ...initial.data,
        idleLockMinutes: 1,
        managerDelegatedKinds: ["cancel", "stock_adjust_over_threshold"],
      });
      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      expect(updated.data.idleLockMinutes).toBe(1);
      expect(updated.data.managerDelegatedKinds).toEqual(["cancel", "stock_adjust_over_threshold"]);

      const reloaded = await handlers["settings.get"]({});
      expect(reloaded).toMatchObject({
        ok: true,
        data: {
          idleLockMinutes: 1,
          managerDelegatedKinds: ["cancel", "stock_adjust_over_threshold"],
        },
      });

      expect(
        await handlers["settings.update"]({ ...initial.data, idleLockMinutes: 0 }),
      ).toMatchObject({ ok: false, code: "INVALID_FIELD" });
      expect(
        await handlers["settings.update"]({
          ...initial.data,
          managerDelegatedKinds: ["below_cost" as never],
        }),
      ).toMatchObject({ ok: false, code: "INVALID_FIELD" });
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);

  it("keeps users, bills and audit history intact after restoring a populated copy (T021)", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-restore-005-"));
    const { handlers, services, testDb, ownerId } = await setupSignedInOwner();
    try {
      const staff = await handlers["users.save"]({
        name: "Counter Staff",
        role: "counter",
        pin: "3344",
      });
      if (!staff.ok) throw new Error(staff.message);
      const item = new InventoryService(testDb.db, testDb.ctx).createItem({
        name: "Wall Putty 20kg",
        unit: "bag",
        pricePaise: 55000,
        openingQtyMilli: 10000,
      }).item;
      const savedBill = new BillingService(testDb.db, testDb.ctx).saveBill({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [{ itemId: item.id, quantityMilli: 1000, ratePaise: 55000, lineDiscountPaise: 0 }],
      });
      const beforeAuditCount = (
        testDb.sqlite.prepare("select count(*) as total from audit_log").get() as { total: number }
      ).total;

      const backupService = new BackupService(testDb.sqlite, testDb.db, testDb.ctx, () => tempDir);
      const backupFile = await backupService.run();
      const restoredPath = path.join(tempDir, "restored.sqlite");
      restoreBackup(backupFile.path, restoredPath);

      const migrationsFolder = path.resolve(process.cwd(), "drizzle");
      const restoredConn = openDatabase(restoredPath, { migrationsFolder });
      try {
        const restoredCtx = ensureSeed(restoredConn.db);
        const restoredGuard = new CommandGuard(restoredConn.db, restoredCtx);
        const restoredHandlers = createHandlers(
          { ...services, guard: restoredGuard } as IServices,
          {
            pickFolder: async () => null,
            pickBackupFile: async () => null,
            pickPdfPath: async () => null,
            pickImportFile: async () => null,
            scheduleRestore: () => {},
          } satisfies IShell,
        );

        // Setup refuses on a populated restored copy.
        expect(
          await restoredHandlers["session.setupOwner"]({ name: "Intruder", pin: "9999" }),
        ).toMatchObject({ ok: false, code: "ALREADY_SET_UP" });

        // Non-owner cannot create a replacement.
        await restoredHandlers["session.signIn"]({ userId: staff.data.user.id, pin: "3344" });
        expect(
          await restoredHandlers["users.save"]({ name: "Rogue", role: "owner", pin: "8888" }),
        ).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });

        // Signed-in active owner creates a replacement via users.save.
        await restoredHandlers["session.switchUser"]({ userId: ownerId, pin: "4826" });
        const replacement = await restoredHandlers["users.save"]({
          name: "Replacement Owner",
          role: "owner",
          pin: "7788",
        });
        expect(replacement.ok).toBe(true);

        // Existing users, bills, and audit history all survive.
        const usersAfter = await restoredHandlers["users.list"]({});
        expect(usersAfter).toMatchObject({ ok: true });
        expect(usersAfter.ok ? usersAfter.data.users : []).toHaveLength(3);
        const billRow = restoredConn.sqlite
          .prepare("select bill_no from bill where id = ?")
          .get(savedBill.bill.id) as { bill_no: string } | undefined;
        expect(billRow?.bill_no).toBe(savedBill.bill.number);
        const afterAuditCount = (
          restoredConn.sqlite.prepare("select count(*) as total from audit_log").get() as {
            total: number;
          }
        ).total;
        expect(afterAuditCount).toBeGreaterThanOrEqual(beforeAuditCount);
      } finally {
        restoredConn.sqlite.close();
      }
    } finally {
      testDb.sqlite.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }, 30000);
});
