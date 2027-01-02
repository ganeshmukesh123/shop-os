import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IImportActionsProps } from "./types";
import { IMPORT_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";

function buildReopenAction(isErrorExpired?: boolean, onReopenFile?: () => void) {
  if (!isErrorExpired || !onReopenFile) return undefined;
  return {
    label: uiText.importFile.reopenFile,
    onClick: onReopenFile,
    testId: TEST_IDS.reopenFileButton,
  };
}

/** What went wrong, if anything, then Close and Confirm import (spec 002 T080, spec 020 M5). */
export function ImportActions(props: IImportActionsProps) {
  const text = uiText.importFile;
  const confirmLabel =
    props.selectedCount !== undefined
      ? fillText(text.confirmSelected, { count: props.selectedCount })
      : text.confirm;
  return (
    <Flex direction="column" gap="3">
      {props.error && (
        <StatusMessage
          testId={TEST_IDS.errorMessage}
          role="danger"
          label={text.errorLabel}
          action={buildReopenAction(props.isErrorExpired, props.onReopenFile)}
        >
          {props.error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button size="3" variant="soft" color="gray" onClick={props.onClose}>
          {uiText.common.close}
        </Button>
        <Button
          data-testid={TEST_IDS.confirmImportButton}
          size="3"
          disabled={!props.canConfirm}
          onClick={props.onConfirm}
        >
          {confirmLabel}
        </Button>
      </Flex>
    </Flex>
  );
}
