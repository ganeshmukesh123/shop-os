import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../../../shared/components/DialogScrollBody";
import { AlertDialog, Flex } from "@radix-ui/themes";
import { LAYOUT } from "../../../../../shared/constants/layout";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ApprovalPrompt } from "../../../../control/ApprovalPrompt";
import { CancelDialogButtons } from "./CancelDialogButtons";
import { CancelReasonField } from "./CancelReasonField";
import type { ICancelBillDialogProps } from "./types";
import { useCancelBill } from "./useCancelBill";
import { useReturnFocus } from "./useReturnFocus";
import { CANCEL_BILL_DIALOG_TEST_IDS as TEST_IDS } from "./constants";

/** Asks why a bill is cancelled (required, FR-017) and says what cancelling does before it is done. */
export function CancelBillDialog({ bill, onClose, onCancelled }: ICancelBillDialogProps) {
  const text = uiText.bills.cancel;
  const {
    reason,
    setReason,
    isBusy,
    errorMessage,
    canCancel,
    cancelBill,
    pendingApproval,
    clearApproval,
  } = useCancelBill(bill.id, onCancelled, bill.number);
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog.Root open onOpenChange={(isNowOpen) => !isNowOpen && !isBusy && onClose()}>
      <AlertDialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth={LAYOUT.cancelDialogWidth}
        onCloseAutoFocus={returnFocus}
      >
        <AlertDialog.Title>{fillText(text.title, { number: bill.number })}</AlertDialog.Title>
        <AlertDialog.Description data-testid={TEST_IDS.effectText} size="2" mb="3">
          {text.effect}
        </AlertDialog.Description>
        <DialogScrollBody gap="3">
          <CancelReasonField reason={reason} onChange={setReason} isDisabled={isBusy} />
        </DialogScrollBody>
        <Flex direction="column" gap="3">
          {errorMessage && (
            <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
              {errorMessage}
            </StatusMessage>
          )}
          <CancelDialogButtons
            isBusy={isBusy}
            canCancel={canCancel}
            onConfirm={() => void cancelBill()}
          />
        </Flex>
      </AlertDialog.Content>
      {pendingApproval && (
        <ApprovalPrompt
          requirement={pendingApproval}
          onApproved={(approvalId) => void cancelBill(approvalId)}
          onRejected={(rejectedReason) => clearApproval(rejectedReason)}
          onCancel={() => clearApproval()}
        />
      )}
    </AlertDialog.Root>
  );
}
