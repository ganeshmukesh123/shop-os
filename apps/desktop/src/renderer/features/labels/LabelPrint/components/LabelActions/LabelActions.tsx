import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { ILabelActionsProps } from "./types";
import { LABEL_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";

/** What went wrong, if anything, then Export PDF and Print, off until an item is chosen (T081). */
export function LabelActions({ error, hasItems, onExport, onPrint }: ILabelActionsProps) {
  const text = uiText.labels;
  return (
    <Flex direction="column" gap="3">
      {error && (
        <StatusMessage role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button
          data-testid={TEST_IDS.exportPdfButton}
          size="3"
          variant="soft"
          disabled={!hasItems}
          onClick={onExport}
        >
          {text.exportPdf}
        </Button>
        <Button data-testid={TEST_IDS.printButton} size="3" disabled={!hasItems} onClick={onPrint}>
          {text.print}
        </Button>
      </Flex>
    </Flex>
  );
}
