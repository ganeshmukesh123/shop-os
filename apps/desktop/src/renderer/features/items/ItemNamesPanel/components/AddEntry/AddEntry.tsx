import { useState } from "react";
import { Box, Button, Flex, TextField } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import type { IAddEntryProps } from "./types";
import { ADD_ENTRY_TEST_IDS as TEST_IDS } from "./constants";

/**
 * A box and Add button for one more name or code. A value already listed is refused with a
 * sentence, as the database's unique rule would refuse it on save; that also keeps row keys unique.
 */
export function AddEntry(props: IAddEntryProps) {
  const [draft, setDraft] = useState("");
  // Said only while the value is still listed: removing the listed row clears it
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const add = () => {
    const value = draft.trim();
    if (value === "") return;
    const isListed = props.isListed(value);
    setDuplicate(isListed ? value : null);
    if (isListed) return;
    props.onAdd(value);
    setDraft("");
  };
  return (
    <Flex direction="column" gap="2">
      <Flex gap="2">
        <Box flexGrow="1">
          <TextField.Root
            data-testid={TEST_IDS.input}
            aria-label={props.boxLabel}
            placeholder={props.boxPlaceholder}
            value={draft}
            disabled={props.isDisabled}
            onChange={(event) => setDraft(event.target.value)}
          />
        </Box>
        <Button
          data-testid={TEST_IDS.addButton}
          variant="soft"
          disabled={props.isDisabled}
          onClick={add}
        >
          {props.buttonLabel}
        </Button>
      </Flex>
      {duplicate !== null && props.isListed(duplicate) && (
        <StatusMessage
          testId={TEST_IDS.duplicateMessage}
          role="warning"
          label={uiText.names.duplicateLabel}
        >
          {props.duplicateText(duplicate)}
        </StatusMessage>
      )}
    </Flex>
  );
}
