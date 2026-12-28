import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import type { IExceptionEvent } from "@shopos/core";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import type { IResolveCellProps } from "./types";
import { RESOLVE_CELL_TEST_IDS as TEST_IDS } from "./constants";

/** The note of a resolved issue, or Resolve, or the open note box (spec 002 T052). */
export function ResolveCell(props: IResolveCellProps) {
  const { event, isResolving, note, isNoteMissing, errorId, ...actions } = props;
  const text = uiText.dataIssues;
  if (event.status === "resolved")
    return (
      <Text data-testid={TEST_IDS.resolutionText} size="2">
        {resolutionOf(event)}
      </Text>
    );
  return isResolving ? (
    <Flex gap="2" align="center" wrap="wrap">
      <TextField.Root
        data-testid={TEST_IDS.noteInput}
        aria-label={text.note}
        placeholder={uiText.placeholders.dataIssues.note}
        value={note}
        {...invalidFieldProps(isNoteMissing, errorId)}
        onChange={(changeEvent) => actions.onNote(changeEvent.target.value)}
      />
      <Button data-testid={TEST_IDS.markResolvedButton} size="2" onClick={actions.onConfirm}>
        {text.confirm}
      </Button>
    </Flex>
  ) : (
    <Button data-testid={TEST_IDS.resolveButton} size="2" variant="soft" onClick={actions.onStart}>
      {text.resolve}
    </Button>
  );
}

const resolutionOf = (event: IExceptionEvent) => event.resolutionNote ?? "";
