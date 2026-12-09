import { Button, Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "../../constants";
import type { IEditFamilyFooterProps } from "../../types";

const TEXT = uiText.editFamily;

/** The change summary, a refused save's message, then Close and Save changes. */
export function EditFamilyFooter(props: IEditFamilyFooterProps) {
  return (
    <Flex direction="column" gap="3" mt="4">
      {props.errorText !== null && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={uiText.family.errorLabel}
        >
          {props.errorText}
        </StatusMessage>
      )}
      <Flex gap="3" align="center" justify="between">
        <Text data-testid={TEST_IDS.summaryText} size="2" color="gray" role="status">
          {props.summaryText}
        </Text>
        <Flex gap="3">
          <Button
            data-testid={TEST_IDS.closeButton}
            size="3"
            variant="soft"
            color="gray"
            onClick={props.onClose}
          >
            {TEXT.close}
          </Button>
          <Button
            data-testid={TEST_IDS.saveButton}
            size="3"
            disabled={props.canSave === false}
            loading={props.isBusy}
            onClick={props.onSave}
          >
            {TEXT.save}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
