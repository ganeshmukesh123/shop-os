import { AlertDialog, Button, Flex } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { DISCARD_DIALOG_MAX_WIDTH, EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "../../constants";
import type { IDiscardChangesDialogProps } from "./types";

const TEXT = uiText.editFamily;

/** "Discard your changes to Apex Exterior Emulsion?" before closing an edited form (FR-020). */
export function DiscardChangesDialog({
  isOpen,
  familyName,
  onDiscard,
  onKeepEditing,
}: IDiscardChangesDialogProps) {
  return (
    <AlertDialog.Root open={isOpen} onOpenChange={(isStillOpen) => isStillOpen || onKeepEditing()}>
      <AlertDialog.Content data-testid={TEST_IDS.discardDialog} maxWidth={DISCARD_DIALOG_MAX_WIDTH}>
        <AlertDialog.Title>{fillText(TEXT.discardTitle, { family: familyName })}</AlertDialog.Title>
        <AlertDialog.Description size="2">{TEXT.discardDescription}</AlertDialog.Description>
        <Flex gap="3" mt="4" justify="end">
          <AlertDialog.Cancel>
            <Button data-testid={TEST_IDS.keepEditingButton} variant="soft" color="gray">
              {TEXT.keepEditing}
            </Button>
          </AlertDialog.Cancel>
          <AlertDialog.Action>
            <Button data-testid={TEST_IDS.discardButton} color="red" onClick={onDiscard}>
              {TEXT.discard}
            </Button>
          </AlertDialog.Action>
        </Flex>
      </AlertDialog.Content>
    </AlertDialog.Root>
  );
}
