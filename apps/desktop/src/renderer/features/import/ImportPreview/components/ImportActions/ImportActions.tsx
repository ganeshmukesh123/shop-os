import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IImportActionsProps } from "./types";
import { IMPORT_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";

/** What went wrong, if anything, then Close and Confirm import (spec 002 T080, spec 020 M5). */
export function ImportActions({
  error,
  canConfirm,
  selectedCount,
  onClose,
  onConfirm,
}: IImportActionsProps) {
  const text = uiText.importFile;
  const confirmLabel =
    selectedCount !== undefined
      ? fillText(text.confirmSelected, { count: selectedCount })
      : text.confirm;
  return (
    <Flex direction="column" gap="3">
      {error && (
        <StatusMessage role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button size="3" variant="soft" color="gray" onClick={onClose}>
          {uiText.common.close}
        </Button>
        <Button
          data-testid={TEST_IDS.confirmImportButton}
          size="3"
          disabled={!canConfirm}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </Flex>
    </Flex>
  );
}
