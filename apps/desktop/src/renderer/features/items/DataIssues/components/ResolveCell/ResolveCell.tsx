import { Button, Flex, Text, TextField } from "@radix-ui/themes";
import type { IExceptionEvent } from "@shopos/core";
import { invalidFieldProps } from "../../../../../shared/forms/invalidFieldProps";
import { uiText } from "../../../../../shared/text/strings";
import { DATA_ISSUES_ERROR_ID } from "../../constants";
import type { IResolveCellProps } from "./types";

/** The note of a resolved issue, or Resolve, or the open note box (spec 002 T052). */
export function ResolveCell(props: IResolveCellProps) {
  const { event, isResolving, note, isNoteMissing, ...actions } = props;
  const text = uiText.dataIssues;
  if (event.status === "resolved") return <Text size="2">{resolutionOf(event)}</Text>;
  return isResolving ? (
    <Flex gap="2" align="center" wrap="wrap">
      <TextField.Root
        aria-label={text.note}
        placeholder={uiText.placeholders.dataIssues.note}
        value={note}
        {...invalidFieldProps(isNoteMissing, DATA_ISSUES_ERROR_ID)}
        onChange={(changeEvent) => actions.onNote(changeEvent.target.value)}
      />
      <Button size="2" onClick={actions.onConfirm}>
        {text.confirm}
      </Button>
    </Flex>
  ) : (
    <Button size="2" variant="soft" onClick={actions.onStart}>
      {text.resolve}
    </Button>
  );
}

const resolutionOf = (event: IExceptionEvent) => event.resolutionNote ?? "";
