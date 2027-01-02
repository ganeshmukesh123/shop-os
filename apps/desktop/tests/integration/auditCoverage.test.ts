import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildHandlersFixture } from "../helpers/handlersFixture";

async function setupSignedInOwner() {
  const fixture = buildHandlersFixture();
  const created = await fixture.handlers["session.setupOwner"]({ name: "Owner", pin: "1234" });
  if (!created.ok) throw new Error(created.message);
  await fixture.handlers["session.signIn"]({ userId: created.data.user.id, pin: "1234" });
  return { ...fixture, ownerId: created.data.user.id };
}

describe("Audit coverage, list, verify, export and retention (T036, T037, T038, T058)", () => {
  it("records item create, price update (changed fields only), settings update, bill save, backup and audited export", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-audit-"));
    const { handlers, testDb } = await setupSignedInOwner();
    try {
      const created = await handlers["items.create"]({
        name: "Putty 1kg",
        unit: "pcs",
        pricePaise: 12000,
        openingQtyMilli: 10000,
      });
      if (!created.ok) throw new Error(created.message);

      const updated = await handlers["items.update"]({
        id: created.data.item.id,
        pricePaise: 12500,
      });
      if (!updated.ok) throw new Error(updated.message);

      const currentSettings = await handlers["settings.get"]({});
      if (!currentSettings.ok) throw new Error(currentSettings.message);
      await handlers["settings.update"]({
        ...currentSettings.data,
        backupFolder: tempDir,
        footer: "Visit again",
      });

      const bill = await handlers["bills.save"]({
        clientBillId: crypto.randomUUID(),
        paymentMode: "cash",
        billDiscountPaise: 0,
        lines: [
          {
            itemId: created.data.item.id,
            quantityMilli: 1000,
            ratePaise: 12500,
            lineDiscountPaise: 0,
          },
        ],
      });
      if (!bill.ok) throw new Error(bill.message);

      const backupRes = await handlers["backup.run"]({});
      expect(backupRes.ok).toBe(true);

      const priceEntries = await handlers["audit.list"]({
        action: "item.update",
        entityId: created.data.item.id,
        limit: 10,
        offset: 0,
      });
      expect(priceEntries.ok).toBe(true);
      if (priceEntries.ok) {
        expect(priceEntries.data.entries).toHaveLength(1);
        expect(priceEntries.data.entries[0]!.beforeJson).toBe('{"pricePaise":12000}');
        expect(priceEntries.data.entries[0]!.afterJson).toBe('{"pricePaise":12500}');
      }

      const settingsEntries = await handlers["audit.list"]({
        action: "settings.update",
        limit: 10,
        offset: 0,
      });
      expect(settingsEntries.ok).toBe(true);
      if (settingsEntries.ok) {
        expect(settingsEntries.data.entries).toHaveLength(1);
        expect(JSON.parse(settingsEntries.data.entries[0]!.afterJson!)).toMatchObject({
          footer: "Visit again",
        });
        expect(settingsEntries.data.entries[0]!.afterJson).not.toContain("Asia/Kolkata");
      }

      const billEntries = await handlers["audit.list"]({
        action: "bill.save",
        entityId: bill.data.bill.id,
        limit: 10,
        offset: 0,
      });
      expect(billEntries).toMatchObject({ ok: true, data: { total: 1 } });

      const backupEntries = await handlers["audit.list"]({
        action: "backup.run",
        limit: 10,
        offset: 0,
      });
      expect(backupEntries).toMatchObject({ ok: true, data: { total: 1 } });

      // Export audit log (requires data.export and records its own data.export entry).
      const exportPath = path.join(tempDir, "audit-export.json");
      const exported = await handlers["audit.export"]({
        from: 0,
        to: Date.now() + 60_000,
        filePath: exportPath,
      });
      expect(exported).toMatchObject({ ok: true, data: { filePath: exportPath } });
      expect(fs.existsSync(exportPath)).toBe(true);
      const exportEntries = await handlers["audit.list"]({
        action: "data.export",
        limit: 10,
        offset: 0,
      });
      expect(exportEntries).toMatchObject({ ok: true, data: { total: 1 } });

      // Verify chain passes cleanly.
      const verifyOk = await handlers["audit.verify"]({});
      expect(verifyOk.ok).toBe(true);
      if (verifyOk.ok) {
        expect(verifyOk.data.checked).toBeGreaterThan(5);
        expect(verifyOk.data.brokenAtSeq).toBeUndefined();
      }

      // Counter role cannot export audit log.
      const counter = await handlers["users.save"]({
        name: "Counter",
        role: "counter",
        pin: "3333",
      });
      if (!counter.ok) throw new Error(counter.message);
      await handlers["session.switchUser"]({ userId: counter.data.user.id, pin: "3333" });
      expect(
        await handlers["audit.export"]({ from: 0, to: Date.now(), filePath: exportPath }),
      ).toMatchObject({ ok: false, code: "PERMISSION_DENIED" });
    } finally {
      testDb.sqlite.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }, 30000);

  it("keeps bill (>7 years) and access (>1 year) audit fixtures queryable with no purge (FR-005, T058)", async () => {
    const { handlers, testDb, ownerId } = await setupSignedInOwner();
    try {
      const now = Date.now();
      const eightYearsAgo = now - 8 * 365 * 24 * 60 * 60 * 1000;
      const twoYearsAgo = now - 2 * 365 * 24 * 60 * 60 * 1000;

      // Record entries via AuditService at historical timestamps (simulating long-running shop history).
      const { AuditService } = await import("../../src/main/services/audit/AuditService");
      testDb.db.transaction((tx) => {
        new AuditService(testDb.db, testDb.ctx, () => eightYearsAgo).record(tx, {
          action: "bill.save",
          userId: ownerId,
          entityType: "bill",
          entityId: "historical-bill-8y",
          afterJson: JSON.stringify({ number: "C1/18-19/000001" }),
        });
        new AuditService(testDb.db, testDb.ctx, () => twoYearsAgo).record(tx, {
          action: "user.sign_in",
          userId: ownerId,
          entityType: "app_user",
          entityId: ownerId,
        });
      });

      const verifyRes = await handlers["audit.verify"]({});
      expect(verifyRes).toMatchObject({ ok: true });

      const oldBill = await handlers["audit.list"]({
        entityId: "historical-bill-8y",
        limit: 10,
        offset: 0,
      });
      expect(oldBill).toMatchObject({ ok: true, data: { total: 1 } });

      const oldAccess = await handlers["audit.list"]({
        action: "user.sign_in",
        to: twoYearsAgo + 1000,
        limit: 10,
        offset: 0,
      });
      expect(oldAccess.ok).toBe(true);
      if (oldAccess.ok) expect(oldAccess.data.total).toBeGreaterThanOrEqual(1);
    } finally {
      testDb.sqlite.close();
    }
  }, 20000);
});
