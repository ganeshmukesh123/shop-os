import { Dialog, Text } from "@radix-ui/themes";
import { StatusMessage } from "../../../shared/components/StatusMessage";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { HistoryTable } from "./components/HistoryTable";
import { useItemHistory } from "./hooks/useItemHistory";
import type { IItemHistoryProps } from "./types";

/** What changed an item's stock, newest first, merged items' rows included (spec 002 T096). */
export function ItemHistory({ item, onClose }: IItemHistoryProps) {
  const text = uiText.history;
  const { events, error } = useItemHistory(item.id);
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content maxWidth="760px">
        <Dialog.Title>{fillText(text.title, { item: item.name })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        {error && (
          <StatusMessage role="danger" label={text.errorLabel}>
            {error}
          </StatusMessage>
        )}
        {events && events.length === 0 && <Text color="gray">{text.empty}</Text>}
        {events && events.length > 0 && <HistoryTable events={events} variantId={item.id} />}
      </Dialog.Content>
    </Dialog.Root>
  );
}
