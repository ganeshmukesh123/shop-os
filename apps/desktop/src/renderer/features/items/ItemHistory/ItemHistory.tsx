import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Dialog, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { useReturnFocus } from "../../../shared/hooks/useReturnFocus";
import { useShopTimeZone } from "../../../shared/hooks/useShopTimeZone";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { HistoryTable } from "./components/HistoryTable";
import { useItemHistory } from "./hooks/useItemHistory";
import type { IItemHistoryProps } from "./types";
import { ITEM_HISTORY_TEST_IDS as TEST_IDS } from "./constants";

/** What changed an item's stock, newest first, merged items' rows included (spec 002 T096). */
export function ItemHistory({ item, onClose }: IItemHistoryProps) {
  const text = uiText.history;
  const { events, error } = useItemHistory(item.id);
  const timeZone = useShopTimeZone();
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        onCloseAutoFocus={returnFocus}
        maxWidth="760px"
      >
        <Dialog.Title>{fillText(text.title, { item: item.name })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DialogScrollBody>
          {error && (
            <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={text.errorLabel}>
              {error}
            </StatusMessage>
          )}
          {events && events.length === 0 && (
            <Text data-testid={TEST_IDS.emptyText} color="gray">
              {text.empty}
            </Text>
          )}
          {events && events.length > 0 && (
            <HistoryTable events={events} variantId={item.id} timeZone={timeZone} />
          )}
        </DialogScrollBody>
      </Dialog.Content>
    </Dialog.Root>
  );
}
