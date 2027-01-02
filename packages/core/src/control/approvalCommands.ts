import type { ApprovalKind, ApprovalStatus } from "./approvalStateMachine";

export const APPROVAL_KINDS = [
  "below_cost",
  "over_discount",
  "over_credit",
  "cancel",
  "return_without_bill",
  "tinted_return",
  "stock_adjust_over_threshold",
  "edit_after_save",
] as const satisfies readonly ApprovalKind[];

export interface IApprovalRecord {
  id: string;
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  subjectFingerprint: string;
  amountPaise: number | null;
  detail: Record<string, unknown>;
  requestedBy: string;
  deviceId: string;
  requestedAt: number;
  expiresAt: number;
  status: ApprovalStatus;
  decidedBy: string | null;
  decidedAt: number | null;
  decisionMode: "pin" | "remote" | null;
  reason: string | null;
  consumedByType: string | null;
  consumedById: string | null;
  consumedAt: number | null;
}

export interface IApprovalRequestInput {
  kind: ApprovalKind;
  subjectType: string;
  subjectId: string;
  subjectFingerprint?: string;
  amountPaise?: number | null;
  detail: Record<string, unknown>;
}

export interface IApprovalDecisionInput {
  approvalId: string;
  approverUserId: string;
  pin: string;
  decision: "approve" | "reject";
  reason?: string;
}

export interface IApprovalListInput {
  from?: number;
  to?: number;
  status?: ApprovalStatus;
  kind?: ApprovalKind;
}

export interface IApprovalCommands {
  "approvals.request": [IApprovalRequestInput, { approval: IApprovalRecord }];
  "approvals.decideAtCounter": [IApprovalDecisionInput, { approval: IApprovalRecord }];
  "approvals.get": [{ approvalId: string }, { approval: IApprovalRecord }];
  "approvals.list": [IApprovalListInput, { approvals: IApprovalRecord[] }];
}

export const APPROVAL_NAMES = [
  "approvals.request",
  "approvals.decideAtCounter",
  "approvals.get",
  "approvals.list",
] as const satisfies readonly (keyof IApprovalCommands)[];

export interface ILineFingerprintInput {
  variantId: string;
  batchId?: string | null;
  unitPricePaise: number;
  quantityMilli: number;
  lineDiscountPaise: number;
}

/** Deterministic SHA-256 fingerprint of cost-relevant bill-line fields (contracts/ipc-commands.md). */
export function lineApprovalFingerprint(
  line: ILineFingerprintInput,
  sha256: (text: string) => string,
): string {
  return sha256(
    JSON.stringify({
      batchId: line.batchId ?? null,
      lineDiscountPaise: line.lineDiscountPaise,
      quantityMilli: line.quantityMilli,
      unitPricePaise: line.unitPricePaise,
      variantId: line.variantId,
    }),
  );
}
