import { Button, Flex, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { EDIT_FAMILY_DIALOG_TEST_IDS as TEST_IDS } from "../../constants";
import type { IEditFamilyFooterProps } from "./types";

const TEXT = uiText.editFamily;

const FooterError = ({ errorText }: { errorText: string | null }) =>
  errorText === null ? null : (
    <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.family.errorLabel}>
      {errorText}
    </StatusMessage>
  );

/** The change summary, a refused save's message, then Close and Save changes. */
export function EditFamilyFooter(props: IEditFamilyFooterProps) {
  const { errorText, summaryText, canSave, isBusy, onClose, onSave } = props;
  return (
    <Flex direction="column" gap="3" pt="4">
      <FooterError errorText={errorText} />
      <Flex gap="3" align="center" justify="between">
        <Text data-testid={TEST_IDS.summaryText} size="2" color="gray" role="status">
          {summaryText}
        </Text>
        <Flex gap="3">
          <Button
            data-testid={TEST_IDS.closeButton}
            size="3"
            variant="soft"
            color="gray"
            disabled={isBusy}
            onClick={onClose}
          >
            {TEXT.close}
          </Button>
          <Button
            data-testid={TEST_IDS.saveButton}
            size="3"
            disabled={canSave === false || isBusy}
            loading={isBusy}
            onClick={onSave}
          >
            {TEXT.save}
          </Button>
        </Flex>
      </Flex>
    </Flex>
  );
}
