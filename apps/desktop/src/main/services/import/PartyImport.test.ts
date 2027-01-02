import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { party, partyLedgerEntry } from "../../db/schema";
import { CommandGuard } from "../../ipc/guard";
import { PartyImportService } from "./PartyImport";
import { createTestDb } from "../../../../tests/helpers/testDb";

function writeTempCsv(dir: string, name: string, lines: string[]): string {
  const filePath = path.join(dir, name);
  fs.writeFileSync(filePath, lines.join("\n"), "utf8");
  return filePath;
}

describe("PartyImportService (T042, T043)", () => {
  it("refuses PREVIEW_HAS_ERRORS, refuses TOTAL_MISMATCH even off by 1 paisa, commits atomically with import_batch_id, and skips duplicates on re-import", () => {
    const testDb = createTestDb();
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-party-import-"));
    try {
      const guard = new CommandGuard(testDb.db, testDb.ctx, true);
      const service = new PartyImportService(testDb.db, testDb.ctx, { ledger: guard.ledger });

      const header =
        "name,type,phones,address,area,pin,gstin,tier,limit,days,opening_balance,as_of_date";

      // 1. File with 1 bad row -> preview reports error; commit throws PREVIEW_HAS_ERRORS with 0 writes.
      const badCsv = writeTempCsv(tmpDir, "bad.csv", [
        header,
        "Sharma Builders,contractor,9876543210,MG Road,Market,400001,,retail,50000,30,10000.00,2026-04-01",
        "Bad Row,customer,123,Addr,Area,4000,,retail,1000,15,500.00,2026-04-01",
      ]);
      const badPreview = service.preview({ filePath: badCsv });
      expect(badPreview.rowsOk).toBe(1);
      expect(badPreview.errors.length).toBeGreaterThan(0);
      expect(() =>
        service.commit({
          previewId: badPreview.previewId,
          confirmedTotalPaise: badPreview.openingTotalPaise,
        }),
      ).toThrowError(expect.objectContaining({ code: "PREVIEW_HAS_ERRORS" }));
      expect(testDb.db.select().from(party).all()).toHaveLength(0);

      // 2. Clean file totaling ₹12,500.50 (1_250_050 paise).
      const cleanCsv = writeTempCsv(tmpDir, "clean.csv", [
        header,
        "Sharma Builders,contractor,9876543210,MG Road,Market,400001,,retail,50000,30,15000.50,2026-04-01",
        "Gupta Hardware,customer,9123456789,Station Rd,Town,400002,,retail,20000,15,-2500.00,2026-04-01",
      ]);
      const cleanPreview = service.preview({ filePath: cleanCsv });
      expect(cleanPreview.rowsOk).toBe(2);
      expect(cleanPreview.errors).toHaveLength(0);
      expect(cleanPreview.openingTotalPaise).toBe(1_250_050);

      // Off by 1 paisa -> TOTAL_MISMATCH, 0 writes.
      expect(() =>
        service.commit({
          previewId: cleanPreview.previewId,
          confirmedTotalPaise: 1_250_049,
        }),
      ).toThrowError(expect.objectContaining({ code: "TOTAL_MISMATCH" }));
      expect(testDb.db.select().from(party).all()).toHaveLength(0);

      // Exact total -> creates 2 parties + 2 opening_balance entries with import_batch_id.
      const committed = service.commit({
        previewId: cleanPreview.previewId,
        confirmedTotalPaise: 1_250_050,
      });
      expect(committed).toEqual({ partiesCreated: 2, openingEntries: 2 });

      const entries = testDb.db.select().from(partyLedgerEntry).all();
      expect(entries).toHaveLength(2);
      expect(entries.every((row) => row.entryType === "opening_balance")).toBe(true);
      expect(entries.every((row) => Boolean(row.importBatchId))).toBe(true);
      expect(guard.ledger.verify().mismatches).toHaveLength(0);

      // Re-importing the exact same file posts nothing new.
      const secondPreview = service.preview({ filePath: cleanCsv });
      const secondCommit = service.commit({
        previewId: secondPreview.previewId,
        confirmedTotalPaise: 1_250_050,
      });
      expect(secondCommit).toEqual({ partiesCreated: 0, openingEntries: 0 });
      expect(testDb.db.select().from(party).all()).toHaveLength(2);
      expect(testDb.db.select().from(partyLedgerEntry).all()).toHaveLength(2);
    } finally {
      testDb.sqlite.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
