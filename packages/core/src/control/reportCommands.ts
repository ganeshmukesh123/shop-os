export type ProblemReportStatus = "new" | "seen" | "done";

export interface IProblemReport {
  id: string;
  screen: string;
  userId: string;
  userName: string;
  text: string;
  photoPath: string | null;
  voicePath: string | null;
  status: ProblemReportStatus;
  createdAt: number;
  updatedAt: number;
}

export interface IProblemReportAttachmentInput {
  bytesBase64: string;
  mimeType?: string;
  fileName?: string;
}

export interface IReportCreateInput {
  screen: string;
  text?: string;
  photoFilePath?: string;
  photoData?: IProblemReportAttachmentInput;
  voiceRecording?: IProblemReportAttachmentInput;
}

export interface IReportCommands {
  "reports.create": [IReportCreateInput, { report: IProblemReport }];
  "reports.list": [{ status?: ProblemReportStatus }, { reports: IProblemReport[] }];
  "reports.setStatus": [{ id: string; status: ProblemReportStatus }, { report: IProblemReport }];
  "reports.export": [{ filePath: string }, { filePath: string }];
  "reports.armMicrophone": [Record<string, never>, { armedUntilMs: number }];
}

export const REPORT_NAMES = [
  "reports.create",
  "reports.list",
  "reports.setStatus",
  "reports.export",
  "reports.armMicrophone",
] as const satisfies readonly (keyof IReportCommands)[];
