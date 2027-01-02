import type { ApprovalKind } from "@shopos/core";

export interface IApprovalRequirement {
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  subjectFingerprint?: string;
  amountPaise?: number | null;
  detail: Record<string, unknown>;
}

export interface IApprovalPromptProps {
  requirement: IApprovalRequirement;
  onApproved: (approvalId: string) => void;
  onRejected: (reason: string) => void;
  onCancel: () => void;
  onTimeout?: () => void;
}
