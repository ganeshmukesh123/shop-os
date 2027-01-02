import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { CoreError } from "@shopos/core";
import { createTestDb, type ITestDb } from "../../../../tests/helpers/testDb";
import { auditLog, problemReport } from "../../db/schema";
import { SessionRepository } from "../../repositories/SessionRepository";
import { SessionManager } from "../../session/SessionManager";
import { encodeTestPin, verifyTestPin } from "../../session/testPins";
import { createMicrophoneArm } from "../../app/permissionPolicy/permissionPolicy";
import { AuditService, type IAuditPort } from "../audit/AuditService";
import { OwnerAccess } from "../users/OwnerAccess";
import { ProblemReportService } from "./ProblemReportService";

/** Reads entry names and raw STORE contents from a ZIP buffer for test assertions. */
function parseStoreZip(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 30 <= zipBuffer.length && zipBuffer.readUInt32LE(offset) === 0x04034b50) {
    const compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const nameLength = zipBuffer.readUInt16LE(offset + 26);
    const extraLength = zipBuffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const name = zipBuffer.subarray(nameStart, nameStart + nameLength).toString("utf8");
    const dataStart = nameStart + nameLength + extraLength;
    const data = zipBuffer.subarray(dataStart, dataStart + compressedSize);
    entries.set(name, Buffer.from(data));
    offset = dataStart + compressedSize;
  }
  return entries;
}

async function setupFixture(auditOverride?: IAuditPort) {
  const testDb: ITestDb = createTestDb();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "shopos-reports-"));
  const dataDir = path.join(tempDir, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const audit = new AuditService(testDb.db, testDb.ctx);
  const users = new SessionRepository(testDb.db, testDb.ctx);
  const session = new SessionManager(users, Date.now, verifyTestPin, audit);
  const ownerAccess = new OwnerAccess(testDb.db, testDb.ctx, session, {
    audit,
    encodePin: encodeTestPin,
  });
  let currentMs = 1_750_000_000_000;
  const microphoneArm = createMicrophoneArm(() => currentMs);
  const service = new ProblemReportService(testDb.db, testDb.ctx, session, {
    audit: auditOverride ?? audit,
    dataDir,
    microphoneArm,
    now: () => currentMs,
  });

  const setup = await ownerAccess.setupOwner({ name: "Rajesh", pin: "4826" });
  await session.signIn(setup.user.id, "4826");

  return {
    testDb,
    tempDir,
    dataDir,
    ownerId: setup.user.id,
    service,
    microphoneArm,
    advanceMs: (deltaMs: number) => {
      currentMs += deltaMs;
    },
    cleanup: () => {
      testDb.sqlite.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

describe("ProblemReportService (T047)", () => {
  it("stores text, photo, and voice with screen, user, and time, copies attachments into dataDir, audits metadata only, and exports zip", async () => {
    const fixture = await setupFixture();
    try {
      const sourcePhoto = path.join(fixture.tempDir, "counter-shot.png");
      const photoBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
      fs.writeFileSync(sourcePhoto, photoBytes);
      const voiceBytes = Buffer.from("fake-webm-voice-note-payload", "utf8");

      const created = fixture.service.create({
        screen: "billing",
        text: "Printer skipped one line on receipt",
        photoFilePath: sourcePhoto,
        voiceRecording: {
          bytesBase64: voiceBytes.toString("base64"),
          mimeType: "audio/webm",
        },
      });

      const report = created.report;
      expect(report.screen).toBe("billing");
      expect(report.userId).toBe(fixture.ownerId);
      expect(report.userName).toBe("Rajesh");
      expect(report.text).toBe("Printer skipped one line on receipt");
      expect(report.status).toBe("new");
      expect(report.createdAt).toBe(1_750_000_000_000);

      // Attachments were copied into <dataDir>/reports/<reportId>/ (not referencing sourcePhoto).
      expect(report.photoPath).toBeTruthy();
      expect(report.photoPath).not.toBe(sourcePhoto);
      expect(report.photoPath!.startsWith(path.join(fixture.dataDir, "reports", report.id))).toBe(
        true,
      );
      expect(fs.readFileSync(report.photoPath!)).toEqual(photoBytes);

      expect(report.voicePath).toBeTruthy();
      expect(report.voicePath!.startsWith(path.join(fixture.dataDir, "reports", report.id))).toBe(
        true,
      );
      expect(fs.readFileSync(report.voicePath!)).toEqual(voiceBytes);

      // Audit entry exists with actor, report ID, and metadata only (no attachment bytes/text dump).
      const reportAudits = fixture.testDb.db
        .select()
        .from(auditLog)
        .all()
        .filter((entry) => entry.action === "problem_report.create");
      expect(reportAudits).toHaveLength(1);
      expect(reportAudits[0]!.userId).toBe(fixture.ownerId);
      expect(reportAudits[0]!.entityId).toBe(report.id);
      const afterMeta = JSON.parse(reportAudits[0]!.afterJson!) as Record<string, unknown>;
      expect(afterMeta).toEqual({
        screen: "billing",
        hasText: true,
        hasPhoto: true,
        hasVoice: true,
        status: "new",
      });
      expect(reportAudits[0]!.afterJson).not.toContain("fake-webm-voice-note-payload");

      // Status update works (only status column changes; immutable fields untouched).
      const updated = fixture.service.setStatus(report.id, "seen");
      expect(updated.report.status).toBe("seen");
      expect(fixture.service.list("seen").reports).toHaveLength(1);

      // Export zip contains reports.json and both attachments.
      const exportPath = path.join(fixture.tempDir, "reports-export.zip");
      const exportResult = fixture.service.exportZip(exportPath);
      expect(exportResult.filePath).toBe(exportPath);

      const zipEntries = parseStoreZip(fs.readFileSync(exportPath));
      expect(zipEntries.has("reports.json")).toBe(true);
      const manifest = JSON.parse(zipEntries.get("reports.json")!.toString("utf8")) as Array<{
        id: string;
        photoEntry: string | null;
        voiceEntry: string | null;
      }>;
      expect(manifest).toHaveLength(1);
      expect(manifest[0]!.id).toBe(report.id);
      expect(zipEntries.get(manifest[0]!.photoEntry!)).toEqual(photoBytes);
      expect(zipEntries.get(manifest[0]!.voiceEntry!)).toEqual(voiceBytes);
    } finally {
      fixture.cleanup();
    }
  });

  it("rejects empty reports with EMPTY_REPORT and leaves no row or audit entry", async () => {
    const fixture = await setupFixture();
    try {
      const auditsBefore = fixture.testDb.db.select().from(auditLog).all().length;

      let caught: unknown;
      try {
        fixture.service.create({ screen: "items", text: "   " });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(CoreError);
      expect((caught as CoreError).code).toBe("EMPTY_REPORT");
      expect(fixture.testDb.db.select().from(problemReport).all()).toHaveLength(0);
      expect(fixture.testDb.db.select().from(auditLog).all().length).toBe(auditsBefore);
    } finally {
      fixture.cleanup();
    }
  });

  it("rolls back report creation and removes copied attachments when audit recording fails", async () => {
    const failingAudit: IAuditPort = {
      record() {
        throw new Error("Simulated audit failure");
      },
    };
    const fixture = await setupFixture(failingAudit);
    try {
      const sourcePhoto = path.join(fixture.tempDir, "fail-shot.png");
      fs.writeFileSync(sourcePhoto, Buffer.from("png-bytes"));

      expect(() =>
        fixture.service.create({
          screen: "items",
          text: "Should roll back",
          photoFilePath: sourcePhoto,
        }),
      ).toThrow("Simulated audit failure");

      expect(fixture.testDb.db.select().from(problemReport).all()).toHaveLength(0);
      const reportsRoot = path.join(fixture.dataDir, "reports");
      const remainingDirs = fs.existsSync(reportsRoot) ? fs.readdirSync(reportsRoot) : [];
      expect(remainingDirs).toHaveLength(0);
    } finally {
      fixture.cleanup();
    }
  });

  it("arms the microphone for 2 minutes", async () => {
    const fixture = await setupFixture();
    try {
      expect(fixture.microphoneArm.isArmed()).toBe(false);
      const result = fixture.service.armMicrophone();
      expect(result.armedUntilMs).toBe(1_750_000_000_000 + 120_000);
      expect(fixture.microphoneArm.isArmed()).toBe(true);
      fixture.advanceMs(120_000);
      expect(fixture.microphoneArm.isArmed()).toBe(false);
    } finally {
      fixture.cleanup();
    }
  });
});
