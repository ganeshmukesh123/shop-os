import type { IBill, IBillLine, IItem } from "@shopos/core";
import type { IApprovalRequirement } from "../../../../control/ApprovalPrompt";

/** What the main process answers when a bill is saved. */
export interface ISavedBill {
  bill: IBill;
  lines: IBillLine[];
  negativeStockItems: IItem[];
}

export interface IBillSave {
  /** The bill that was just saved, until the cashier starts a new one. */
  saved: ISavedBill | null;
  isSaving: boolean;
  save: () => Promise<void>;
  startNewBill: () => void;
  pendingApproval: IApprovalRequirement | null;
  approveAndRetry: (approvalId: string) => void;
  rejectApproval: (reason: string) => void;
  timeoutApproval: () => void;
  cancelApproval: () => void;
}
