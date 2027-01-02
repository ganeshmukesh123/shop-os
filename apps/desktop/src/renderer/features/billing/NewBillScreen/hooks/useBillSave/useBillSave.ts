import { useCallback, useEffect, useRef, useState } from "react";
import type { IDraftEvaluation } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { useToast } from "../../../../../shared/components/Toast";
import { uiText } from "../../../../../shared/text/strings";
import {
  extractApprovalRequirement,
  type IApprovalRequirement,
} from "../../../../control/ApprovalPrompt";
import type { IBillForm } from "../../../billForm";
import type { IBillSave, ISavedBill } from "./types";

/** The `bills.save` input for a valid bill; the clientBillId makes a retry safe. */
function buildSaveInput(
  form: IBillForm,
  evaluation: IDraftEvaluation,
  approvalIds: readonly string[],
) {
  return {
    clientBillId: form.clientBillId,
    ...(form.partyId ? { partyId: form.partyId } : {}),
    ...(form.tierCode ? { tierCode: form.tierCode } : {}),
    customerName: form.customerName.trim() || undefined,
    paymentMode: form.paymentMode,
    billDiscountPaise: evaluation.billDiscountPaise,
    ...(approvalIds.length > 0 ? { approvalIds: [...approvalIds] } : {}),
    // A line in another unit is sent as typed (2 roll); the main process converts it again
    // A tinted can carries its tint (spec 002 T064)
    lines: (evaluation.input ?? []).map(
      ({
        draftLineKey,
        itemId,
        quantityMilli,
        ratePaise,
        lineDiscountPaise,
        enteredUom,
        qtyEnteredMilli,
        tint,
        machineTint,
        batchId,
        isManualPrice,
        approvalId,
        quotationLineId,
      }) => ({
        ...(draftLineKey ? { draftLineKey } : {}),
        ...(enteredUom
          ? { itemId, quantityMilli: qtyEnteredMilli!, ratePaise, lineDiscountPaise, enteredUom }
          : { itemId, quantityMilli, ratePaise, lineDiscountPaise }),
        ...(tint ? { tint } : {}),
        ...(machineTint ? { machineTint } : {}),
        ...(batchId ? { batchId } : {}),
        ...(isManualPrice ? { isManualPrice: true } : {}),
        ...(approvalId ? { approvalId } : {}),
        ...(quotationLineId ? { quotationLineId } : {}),
      }),
    ),
  };
}

/** Ctrl+S (Cmd+S on a Mac) saves the bill while the screen is open. */
function useSaveShortcut(save: () => Promise<void>): void {
  useEffect(() => {
    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      const isSaveShortcut =
        (keyboardEvent.ctrlKey || keyboardEvent.metaKey) && keyboardEvent.key.toLowerCase() === "s";
      if (isSaveShortcut) {
        keyboardEvent.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [save]);
}

/** Saves the bill once (button or Ctrl/Cmd+S), shows why it could not, and remembers the result. */
export function useBillSave(
  form: IBillForm,
  evaluation: IDraftEvaluation,
  onSaved: () => void,
  onRevertBelowCostLine?: (lineKey: string) => void,
): IBillSave {
  const toast = useToast();
  const [saved, setSaved] = useState<ISavedBill | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<IApprovalRequirement | null>(null);
  const collectedApprovals = useRef<string[]>([]);
  // State updates only on the next render, so a second Ctrl+S in the same moment would still see
  // isSaving false; the ref blocks it at once.
  const isSaveRunning = useRef(false);

  const runSave = useCallback(
    async (approvalIds: readonly string[]) => {
      if (form.draft.lines.some((line) => line.guard === "above_mrp")) {
        toast("error", uiText.advancedBilling.guards.blockedAboveMrpToast);
        return;
      }
      const isInvalid = evaluation.valid === false;
      if (isInvalid) {
        toast("error", evaluation.errors[0] ?? uiText.bill.checkBill);
        return;
      }
      const isBlocked = evaluation.input === null || isSaveRunning.current;
      if (isBlocked) {
        return;
      }
      isSaveRunning.current = true;
      setIsSaving(true);
      try {
        setSaved(await call("bills.save", buildSaveInput(form, evaluation, approvalIds)));
        collectedApprovals.current = [];
        setPendingApproval(null);
        onSaved();
      } catch (caughtError) {
        const requirement = extractApprovalRequirement(caughtError);
        if (requirement) {
          setPendingApproval(requirement);
        } else {
          collectedApprovals.current = [];
          toast("error", messageOf(caughtError));
        }
      } finally {
        isSaveRunning.current = false;
        setIsSaving(false);
      }
    },
    [evaluation, form, onSaved, toast],
  );

  const save = useCallback(async () => {
    collectedApprovals.current = [];
    await runSave([]);
  }, [runSave]);

  const approveAndRetry = useCallback(
    (approvalId: string) => {
      setPendingApproval(null);
      collectedApprovals.current = [...collectedApprovals.current, approvalId];
      void runSave(collectedApprovals.current);
    },
    [runSave],
  );

  const rejectApproval = useCallback(
    (reason: string) => {
      if (pendingApproval?.kind === "below_cost" && onRevertBelowCostLine) {
        onRevertBelowCostLine(pendingApproval.subjectId);
      }
      collectedApprovals.current = [];
      setPendingApproval(null);
      toast("error", `${uiText.controlAdmin.approval.rejectedToast}: ${reason}`);
    },
    [onRevertBelowCostLine, pendingApproval, toast],
  );

  const timeoutApproval = useCallback(() => {
    if (pendingApproval?.kind === "below_cost" && onRevertBelowCostLine) {
      onRevertBelowCostLine(pendingApproval.subjectId);
    }
    collectedApprovals.current = [];
    setPendingApproval(null);
    toast("error", uiText.advancedBilling.guards.approvalTimedOutToast);
  }, [onRevertBelowCostLine, pendingApproval, toast]);

  const cancelApproval = useCallback(() => {
    collectedApprovals.current = [];
    setPendingApproval(null);
  }, []);

  useSaveShortcut(save);

  const startNewBill = useCallback(() => setSaved(null), []);

  return {
    saved,
    isSaving,
    save,
    startNewBill,
    pendingApproval,
    approveAndRetry,
    rejectApproval,
    timeoutApproval,
    cancelApproval,
  };
}
