import { useState } from "react";
import { Button, Dialog, Flex, RadioGroup, Text, TextArea, TextField } from "@radix-ui/themes";
import { formatQuantity, type Item } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage/StatusMessage";
import { uiText } from "../../../shared/text/strings";
import { call, messageOf } from "../../../shared/api/api";
import { useToast } from "../../../shared/components/Toast";
import { invalidFieldProps } from "../../../shared/forms/invalidFieldProps";
import { ADJUST_ERROR_ID, ADJUST_NOTE_ERROR, ADJUST_QUANTITY_ERROR } from "./constants";
import { readAdjustQuantity } from "./readAdjustQuantity";

export function AdjustStockDialog({
  item,
  onClose,
  onDone,
}: {
  item: Item;
  onClose: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"add" | "set">("add");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const quantityMilli = readAdjustQuantity(mode, qty);
  const isQuantityInvalid = error === ADJUST_QUANTITY_ERROR && quantityMilli === null;
  const isNoteInvalid = error === ADJUST_NOTE_ERROR && note.trim() === "";

  async function save() {
    if (quantityMilli === null) return setError(ADJUST_QUANTITY_ERROR);
    if (!note.trim()) return setError(ADJUST_NOTE_ERROR);
    setBusy(true);
    try {
      await call("stock.adjust", {
        itemId: item.id,
        mode,
        quantityMilli,
        note,
      });
      toast("success", `${item.name}: stock updated`);
      onDone();
    } catch (caughtError) {
      setError(messageOf(caughtError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content maxWidth="440px">
        <Dialog.Title>
          {uiText.adjust.title}: {item.name}
        </Dialog.Title>
        <Dialog.Description size="2" mb="3">
          Current stock: {formatQuantity(item.stockMilli)} {item.unit}
        </Dialog.Description>
        <Flex direction="column" gap="3">
          <RadioGroup.Root
            value={mode}
            onValueChange={(selectedMode) => setMode(selectedMode as "add" | "set")}
            aria-label={uiText.adjust.mode}
          >
            <RadioGroup.Item value="add">{uiText.adjust.add}</RadioGroup.Item>
            <RadioGroup.Item value="set">{uiText.adjust.set}</RadioGroup.Item>
          </RadioGroup.Root>
          <label>
            <Text as="div" size="2" weight="bold" mb="1">
              {uiText.adjust.quantity} ({item.unit})
            </Text>
            <TextField.Root
              size="3"
              autoFocus
              inputMode="decimal"
              value={qty}
              placeholder={uiText.placeholders.item.adjustQuantity}
              {...invalidFieldProps(isQuantityInvalid, ADJUST_ERROR_ID)}
              onChange={(changeEvent) => setQty(changeEvent.target.value)}
              onKeyDown={(keyboardEvent) => keyboardEvent.key === "Enter" && void save()}
            />
          </label>
          <label>
            <Text as="div" size="2" weight="bold" mb="1">
              {uiText.adjust.note}
            </Text>
            <TextArea
              size="3"
              maxLength={200}
              value={note}
              placeholder={uiText.placeholders.item.adjustNote}
              {...invalidFieldProps(isNoteInvalid, ADJUST_ERROR_ID)}
              onChange={(changeEvent) => setNote(changeEvent.target.value)}
            />
          </label>
          {error && (
            <StatusMessage id={ADJUST_ERROR_ID} role="danger" label={uiText.status.error}>
              {error}
            </StatusMessage>
          )}
        </Flex>
        <Flex gap="3" mt="4" justify="end">
          <Button variant="soft" color="gray" size="3" onClick={onClose}>
            {uiText.form.cancel}
          </Button>
          <Button size="3" onClick={() => void save()} loading={busy}>
            {uiText.adjust.save}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
