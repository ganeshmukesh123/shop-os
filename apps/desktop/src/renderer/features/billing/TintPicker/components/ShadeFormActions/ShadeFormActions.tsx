import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { IShadeFormActionsProps } from "./types";
import { SHADE_FORM_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";

/** What went wrong, if anything, then Back and Save shade (T064). */
export function ShadeFormActions({
  error,
  errorId,
  isSaving,
  onCancel,
  onSave,
}: IShadeFormActionsProps) {
  const text = uiText.bill.tintPicker;
  return (
    <Flex direction="column" gap="3">
      {error && (
        <StatusMessage
          id={errorId}
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={text.errorLabel}
        >
          {error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button
          data-testid={TEST_IDS.backButton}
          size="3"
          variant="soft"
          color="gray"
          disabled={isSaving}
          onClick={onCancel}
        >
          {text.custom.cancel}
        </Button>
        <Button
          data-testid={TEST_IDS.saveShadeButton}
          size="3"
          disabled={isSaving}
          onClick={onSave}
        >
          {text.custom.save}
        </Button>
      </Flex>
    </Flex>
  );
}
