export interface IAuditEntry {
  seq: number;
  action: string;
  entityType: string | null;
  entityId: string | null;
  userId: string | null;
  userName: string | null;
  deviceId: string;
  deviceTime: number;
  beforeJson: string | null;
  afterJson: string | null;
  reason: string | null;
}

export interface IAuditListInput {
  from?: number;
  to?: number;
  userId?: string;
  action?: string;
  entityType?: string;
  entityId?: string;
  limit: number;
  offset: number;
}

export interface IAuditVerifyResult {
  checked: number;
  brokenAtSeq?: number;
}

export interface IAuditExportInput {
  from: number;
  to: number;
  filePath: string;
}

export interface IAuditCommands {
  "audit.list": [IAuditListInput, { entries: IAuditEntry[]; total: number }];
  "audit.verify": [Record<string, never>, IAuditVerifyResult];
  "audit.export": [IAuditExportInput, { filePath: string }];
}

export const AUDIT_NAMES = [
  "audit.list",
  "audit.verify",
  "audit.export",
] as const satisfies readonly (keyof IAuditCommands)[];
