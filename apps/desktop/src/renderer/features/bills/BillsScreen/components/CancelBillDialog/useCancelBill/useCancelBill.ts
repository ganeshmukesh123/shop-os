import { useState } from "react";
import type { IBill } from "@shopos/core";
import { call, messageOf } from "../../../../../../shared/api/api";
import {
  extractApprovalRequirement,
  type IApprovalRequirement,
} from "../../../../../control/ApprovalPrompt";
import type { ICancelBillState } from "./types";

/**
 * The cancel step of one bill: the reason being typed, whether the cancel is running, and why it
 * failed. A blank reason never reaches the main process (FR-017); it answers REASON_REQUIRED anyway.
 */
export function useCancelBill(
  billId: string,
  onCancelled: (cancelledBill: IBill) => void,
  billNumber?: string,
): ICancelBillState {
  const [reason, setReason] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<IApprovalRequirement | null>(null);

  async function cancelBill(approvalId?: string) {
    setIsBusy(true);
    setErrorMessage(null);
    setPendingApproval(null);
    try {
      const payload = approvalId
        ? { id: billId, reason: reason.trim(), approvalId }
        : { id: billId, reason: reason.trim() };
      const { bill } = await call("bills.cancel", payload);
      onCancelled(bill);
    } catch (caughtError) {
      const requirement = extractApprovalRequirement(caughtError, {
        kind: "cancel",
        subjectType: "bill",
        subjectId: billId,
        amountPaise: null,
        detail: billNumber ? { billNo: billNumber } : {},
      });
      if (requirement) {
        setPendingApproval(requirement);
      } else {
        setErrorMessage(messageOf(caughtError));
      }
      setIsBusy(false);
    }
  }

  return {
    reason,
    setReason,
    isBusy,
    errorMessage,
    canCancel: reason.trim() !== "",
    cancelBill,
    pendingApproval,
    clearApproval: (reasonText?: string) => {
      setPendingApproval(null);
      if (reasonText) setErrorMessage(reasonText);
    },
  };
}
