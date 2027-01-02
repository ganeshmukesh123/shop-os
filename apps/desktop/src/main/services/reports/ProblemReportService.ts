import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  CoreError,
  type IProblemReport,
  type IProblemReportAttachmentInput,
  type IReportCreateInput,
  type ProblemReportStatus,
} from "@shopos/core";
import type { DB } from "../../db/connection";
import type { ICtx } from "../../db/seed";
import type { IMicrophoneArm } from "../../app/permissionPolicy/permissionPolicy";
import { createMicrophoneArm } from "../../app/permissionPolicy/permissionPolicy";
import { ReportRepository } from "../../repositories/ReportRepository";
import type { SessionManager } from "../../session/SessionManager";
import type { IAuditPort } from "../audit/AuditService";
import { buildStoreZip, type IZipEntry } from "./zipWriter";

const REPORTS_FOLDER_NAME = "reports";
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

export interface IProblemReportServiceOptions {
  audit: IAuditPort;
  dataDir: string;
  microphoneArm?: IMicrophoneArm;
  now?: () => number;
}

function extensionForMime(mimeType: string | undefined, fallback: string): string {
  const normalized = (mimeType ?? "").toLowerCase().split(";")[0]?.trim() ?? "";
  const map: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "audio/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/mp4": ".m4a",
  };
  return map[normalized] ?? fallback;
}

function safeExtension(
  fileName: string | undefined,
  mimeType: string | undefined,
  fallback: string,
) {
  if (fileName) {
    const ext = path.extname(fileName).toLowerCase();
    if (/^\.[a-z0-9]{1,8}$/.test(ext)) return ext;
  }
  return extensionForMime(mimeType, fallback);
}

function decodeBase64Attachment(attachment: IProblemReportAttachmentInput): Buffer {
  const raw = Buffer.from(attachment.bytesBase64, "base64");
  if (raw.length === 0) throw new CoreError("INVALID_FIELD", "Attachment is empty.");
  if (raw.length > MAX_ATTACHMENT_BYTES) {
    throw new CoreError("FILE_TOO_LARGE", "Attachment is larger than 15 MB.");
  }
  return raw;
}

export class ProblemReportService {
  private readonly repo: ReportRepository;
  private readonly audit: IAuditPort;
  private readonly reportsDir: string;
  private readonly microphoneArm: IMicrophoneArm;
  private readonly now: () => number;

  constructor(
    private readonly db: DB,
    ctx: ICtx,
    private readonly session: SessionManager,
    options: IProblemReportServiceOptions,
  ) {
    this.repo = new ReportRepository(db, ctx);
    this.audit = options.audit;
    this.reportsDir = path.join(options.dataDir, REPORTS_FOLDER_NAME);
    this.microphoneArm = options.microphoneArm ?? createMicrophoneArm(options.now);
    this.now = options.now ?? (() => Date.now());
  }

  private requireActorId(): string {
    const actor = this.session.current().user;
    if (!actor) throw new CoreError("NOT_SIGNED_IN", "Sign in first.");
    return actor.id;
  }

  private storePhoto(
    reportDir: string,
    photoFilePath: string | undefined,
    photoData: IProblemReportAttachmentInput | undefined,
  ): string | null {
    if (photoFilePath) {
      if (!fs.existsSync(photoFilePath)) {
        throw new CoreError("UNREADABLE_FILE", "Photo file could not be read.");
      }
      const stat = fs.statSync(photoFilePath);
      if (stat.size > MAX_ATTACHMENT_BYTES) {
        throw new CoreError("FILE_TOO_LARGE", "Photo is larger than 15 MB.");
      }
      const ext = safeExtension(path.basename(photoFilePath), undefined, ".png");
      const targetPath = path.join(reportDir, `photo${ext}`);
      fs.mkdirSync(reportDir, { recursive: true });
      fs.copyFileSync(photoFilePath, targetPath);
      return targetPath;
    }
    if (photoData) {
      const bytes = decodeBase64Attachment(photoData);
      const ext = safeExtension(photoData.fileName, photoData.mimeType, ".png");
      const targetPath = path.join(reportDir, `photo${ext}`);
      fs.mkdirSync(reportDir, { recursive: true });
      fs.writeFileSync(targetPath, bytes);
      return targetPath;
    }
    return null;
  }

  private storeVoice(
    reportDir: string,
    voiceRecording: IProblemReportAttachmentInput | undefined,
  ): string | null {
    if (!voiceRecording) return null;
    const bytes = decodeBase64Attachment(voiceRecording);
    const ext = safeExtension(voiceRecording.fileName, voiceRecording.mimeType, ".webm");
    const targetPath = path.join(reportDir, `voice${ext}`);
    fs.mkdirSync(reportDir, { recursive: true });
    fs.writeFileSync(targetPath, bytes);
    return targetPath;
  }

  create(input: IReportCreateInput): { report: IProblemReport } {
    const userId = this.requireActorId();
    const screen = input.screen.trim();
    if (!screen) throw new CoreError("INVALID_FIELD", "Screen name is required.");
    const text = (input.text ?? "").trim();
    const hasPhoto = Boolean(input.photoFilePath || input.photoData);
    const hasVoice = Boolean(input.voiceRecording);
    if (!text && !hasPhoto && !hasVoice) {
      throw new CoreError(
        "EMPTY_REPORT",
        "Add a note, a photo, or a voice recording before sending.",
      );
    }

    const reportId = randomUUID();
    const reportDir = path.join(this.reportsDir, reportId);
    const nowMs = this.now();
    let photoPath: string | null = null;
    let voicePath: string | null = null;

    try {
      photoPath = this.storePhoto(reportDir, input.photoFilePath, input.photoData);
      voicePath = this.storeVoice(reportDir, input.voiceRecording);

      const created = this.db.transaction((tx) => {
        this.repo.insert(tx, {
          id: reportId,
          screen,
          userId,
          text,
          photoPath,
          voicePath,
          status: "new",
          nowMs,
        });
        this.audit.record(tx, {
          action: "problem_report.create",
          userId,
          entityType: "problem_report",
          entityId: reportId,
          afterJson: JSON.stringify({
            screen,
            hasText: text.length > 0,
            hasPhoto: photoPath !== null,
            hasVoice: voicePath !== null,
            status: "new",
          }),
        });
        return this.repo.getById(reportId, tx);
      });

      if (!created) throw new CoreError("INTERNAL", "Report could not be loaded after save.");
      return { report: created };
    } catch (caughtError) {
      fs.rmSync(reportDir, { recursive: true, force: true });
      throw caughtError;
    }
  }

  list(status?: ProblemReportStatus): { reports: IProblemReport[] } {
    return { reports: this.repo.list(status) };
  }

  setStatus(id: string, status: ProblemReportStatus): { report: IProblemReport } {
    const userId = this.requireActorId();
    const existing = this.repo.getById(id);
    if (!existing) throw new CoreError("NOT_FOUND", "Problem report not found.");
    const nowMs = this.now();
    const updated = this.db.transaction((tx) => {
      this.repo.updateStatus(tx, id, status, nowMs);
      this.audit.record(tx, {
        action: "problem_report.status",
        userId,
        entityType: "problem_report",
        entityId: id,
        beforeJson: JSON.stringify({ status: existing.status }),
        afterJson: JSON.stringify({ status }),
      });
      return this.repo.getById(id, tx);
    });
    if (!updated) throw new CoreError("NOT_FOUND", "Problem report not found.");
    return { report: updated };
  }

  exportZip(filePath: string): { filePath: string } {
    const userId = this.requireActorId();
    const reports = this.repo.list();
    const entries: IZipEntry[] = [];
    const manifest = reports.map((report) => {
      const photoZipPath = this.collectAttachment(entries, report.id, report.photoPath);
      const voiceZipPath = this.collectAttachment(entries, report.id, report.voicePath);
      return {
        id: report.id,
        screen: report.screen,
        userId: report.userId,
        userName: report.userName,
        text: report.text,
        status: report.status,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
        photoEntry: photoZipPath,
        voiceEntry: voiceZipPath,
      };
    });

    entries.unshift({
      name: "reports.json",
      data: Buffer.from(JSON.stringify(manifest, null, 2), "utf8"),
    });

    try {
      const zipBytes = buildStoreZip(entries);
      fs.writeFileSync(filePath, zipBytes);
    } catch {
      throw new CoreError("WRITE_FAILED", "Could not write the problem reports export.");
    }

    this.db.transaction((tx) => {
      this.audit.record(tx, {
        action: "problem_report.export",
        userId,
        entityType: "problem_report",
        afterJson: JSON.stringify({ filePath, count: reports.length }),
      });
    });

    return { filePath };
  }

  private collectAttachment(
    entries: IZipEntry[],
    reportId: string,
    attachmentPath: string | null,
  ): string | null {
    if (!attachmentPath || !fs.existsSync(attachmentPath)) return null;
    const entryName = `attachments/${reportId}/${path.basename(attachmentPath)}`;
    entries.push({ name: entryName, data: fs.readFileSync(attachmentPath) });
    return entryName;
  }

  armMicrophone(): { armedUntilMs: number } {
    this.requireActorId();
    return { armedUntilMs: this.microphoneArm.arm() };
  }
}
