import { Flex } from "@radix-ui/themes";
import { formatQuantity } from "@shopos/core";
import { StatusMessage } from "../../../../../shared/components/StatusMessage/StatusMessage";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { IItemFormMessagesProps } from "./types";
import { ITEM_FORM_MESSAGES_TEST_IDS as TEST_IDS } from "./constants";

/** The Error messages for the form, and the Duplicate name warning with the items already there. */
export function ItemFormMessages({
  errors,
  errorsId,
  duplicateItems,
  duplicateId,
}: IItemFormMessagesProps) {
  return (
    <>
      {errors.length > 0 && (
        <Flex id={errorsId} direction="column" gap="2">
          {errors.map((errorMessage) => (
            <StatusMessage
              testId={TEST_IDS.errorMessage}
              key={errorMessage}
              role="danger"
              label={uiText.status.error}
            >
              {errorMessage}
            </StatusMessage>
          ))}
        </Flex>
      )}
      {duplicateItems.length > 0 && (
        <StatusMessage
          id={duplicateId}
          testId={TEST_IDS.duplicateMessage}
          role="warning"
          label={uiText.status.duplicate}
        >
          {uiText.form.duplicateTitle}. {uiText.form.duplicateHelp}{" "}
          {duplicateItems
            .map((duplicateItem) =>
              fillText(uiText.form.duplicateItem, {
                name: duplicateItem.name,
                quantity: formatQuantity(duplicateItem.stockMilli),
                unit: duplicateItem.unit,
              }),
            )
            .join("; ")}
        </StatusMessage>
      )}
    </>
  );
}
