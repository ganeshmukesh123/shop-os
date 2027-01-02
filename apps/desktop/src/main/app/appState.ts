import type { IConnection } from "../db/connection";
import type { ICtx } from "../db/seed";
import type { BackupService } from "../services/BackupService";

/** What the running app holds between start-up, the backup timer, restore and quit. */
export interface IAppState {
  connection: IConnection | null;
  context: ICtx | null;
  backup: BackupService | null;
  backupTimer: NodeJS.Timeout | null;
  stopAudit?: () => void;
  stopLedgerVerify?: () => void;
  isQuitting: boolean;
}

export function createAppState(): IAppState {
  return { connection: null, context: null, backup: null, backupTimer: null, isQuitting: false };
}

export function stopBackupTimer(state: IAppState): void {
  if (state.backupTimer) clearInterval(state.backupTimer);
}
