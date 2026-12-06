import { Button, Flex } from "@radix-ui/themes";
import { StatusMessage } from "../../../../../shared/components/StatusMessage";
import { uiText } from "../../../../../shared/text/strings";
import { CUSTOM_SHADE_ERROR_ID } from "../../constants";
import type { IShadeFormActionsProps } from "./types";

/** What went wrong, if anything, then Back and Save shade (T064). */
export function ShadeFormActions({ error, isSaving, onCancel, onSave }: IShadeFormActionsProps) {
  const text = uiText.bill.tintPicker;
  return (
    <Flex direction="column" gap="3">
      {error && (
        <StatusMessage id={CUSTOM_SHADE_ERROR_ID} role="danger" label={text.errorLabel}>
          {error}
        </StatusMessage>
      )}
      <Flex gap="3" justify="end">
        <Button size="3" variant="soft" color="gray" disabled={isSaving} onClick={onCancel}>
          {text.custom.cancel}
        </Button>
        <Button size="3" disabled={isSaving} onClick={onSave}>
          {text.custom.save}
        </Button>
      </Flex>
    </Flex>
  );
}
