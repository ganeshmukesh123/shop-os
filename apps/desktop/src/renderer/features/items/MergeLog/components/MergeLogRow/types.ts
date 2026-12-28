import type { IMergeListRow } from "@shopos/core";

export interface IMergeLogRowProps {
  merge: IMergeListRow;
  nowMs: number;
  /** The shop's time zone, for the day of the merge */
  timeZone: string;
  /** This row's reason box is open */
  isReversing: boolean;
  reason: string;
  /** The open reason box is what Confirm found missing */
  isReasonMissing: boolean;
  errorId: string;
  onStartReverse: () => void;
  onReason: (reason: string) => void;
  onConfirm: () => void;
}
