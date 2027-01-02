import type { IBackupStatus } from "@shopos/core";

export interface IBackupSectionProps {
  backupFolder: string;
  /** Null until the first status has been read. */
  status: IBackupStatus | null;
  isBackingUp: boolean;
  onChooseFolder: () => void;
  onBackUpNow: () => void;
  onRestore: () => void;
  canEditBackup?: boolean;
  canExport?: boolean;
}
