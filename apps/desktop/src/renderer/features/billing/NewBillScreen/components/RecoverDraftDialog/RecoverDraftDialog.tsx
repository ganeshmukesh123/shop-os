import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../../../shared/components/DialogScrollBody";
import { Button, Dialog, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IRecoverDraftDialogProps } from "./types";
import { RECOVER_DRAFT_DIALOG_TEST_IDS as TEST_IDS } from "./constants";

/** Offers the bill that was open when the app last closed; the cashier continues or discards it. */
export function RecoverDraftDialog({ draftForm, onDiscard, onContinue }: IRecoverDraftDialogProps) {
  const lineCount = draftForm.draft.lines.length;
  return (
    <Dialog.Root open>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth="440px"
      >
        <Dialog.Title data-testid={TEST_IDS.titleHeading}>{uiText.bill.recoverTitle}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {uiText.bill.recoverBody}
        </Dialog.Description>
        <DialogScrollBody>
          <StatusMessage testId={TEST_IDS.draftMessage} role="neutral" label={uiText.status.draft}>
            {fillText(lineCount === 1 ? uiText.bill.draftLineOne : uiText.bill.draftLineOther, {
              count: lineCount,
            })}{" "}
            {draftForm.draft.lines.map((draftLine) => draftLine.name).join(", ")}
          </StatusMessage>
        </DialogScrollBody>
        <Flex gap="3" justify="end">
          <Button
            data-testid={TEST_IDS.discardButton}
            variant="soft"
            color="gray"
            size="3"
            onClick={onDiscard}
          >
            {uiText.bill.discard}
          </Button>
          <Button data-testid={TEST_IDS.continueButton} size="3" autoFocus onClick={onContinue}>
            {uiText.bill.recover}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
