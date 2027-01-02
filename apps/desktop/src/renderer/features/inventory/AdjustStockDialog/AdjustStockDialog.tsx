import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { useId, useState } from "react";
import { Button, Dialog, Flex, RadioGroup, Text, TextArea, TextField } from "@radix-ui/themes";
import { formatQuantity, type IItem } from "@shopos/core";
import { StatusMessage } from "../../../shared/components/StatusMessage/StatusMessage";
import { useReturnFocus } from "../../../shared/hooks/useReturnFocus";
import { uiText } from "../../../shared/text/strings";
import { call, messageOf } from "../../../shared/api/api";
import { useToast } from "../../../shared/components/Toast";
import { invalidFieldProps } from "../../../shared/forms/invalidFieldProps";
import {
  ApprovalPrompt,
  extractApprovalRequirement,
  type IApprovalRequirement,
} from "../../control/ApprovalPrompt";
import { ADJUST_STOCK_DIALOG_TEST_IDS as TEST_IDS } from "./constants";
import { readAdjustQuantity } from "./readAdjustQuantity";

export function AdjustStockDialog({
  item,
  onClose,
  onDone,
}: {
  item: IItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const errorId = useId();
  const toast = useToast();
  const [mode, setMode] = useState<"add" | "set">("add");
  const returnFocus = useReturnFocus();
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<"quantity" | "note" | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingApproval, setPendingApproval] = useState<IApprovalRequirement | null>(null);

  const quantityMilli = readAdjustQuantity(mode, qty);
  const clearInvalid = (field: "quantity" | "note") => {
    if (invalidField === field) {
      setInvalidField(null);
      setError(null);
    }
  };

  async function save(approvalId?: string) {
    if (quantityMilli === null) {
      setInvalidField("quantity");
      return setError(uiText.adjust.quantityError);
    }
    if (!note.trim()) {
      setInvalidField("note");
      return setError(uiText.adjust.noteError);
    }
    setInvalidField(null);
    setPendingApproval(null);
    setBusy(true);
    try {
      await call("stock.adjust", {
        itemId: item.id,
        mode,
        quantityMilli,
        note,
        ...(approvalId ? { approvalId } : {}),
      });
      toast("success", `${item.name}: stock updated`);
      onDone();
    } catch (caughtError) {
      const requirement = extractApprovalRequirement(caughtError, {
        kind: "stock_adjust_over_threshold",
        subjectType: "item",
        subjectId: item.id,
        detail: { item: item.name },
      });
      if (requirement) {
        setPendingApproval(requirement);
      } else {
        setError(messageOf(caughtError));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        onCloseAutoFocus={returnFocus}
        data-testid={TEST_IDS.dialog}
        maxWidth="440px"
      >
        <Dialog.Title>
          {uiText.adjust.title}: {item.name}
        </Dialog.Title>
        <Dialog.Description data-testid={TEST_IDS.currentStockText} size="2" mb="3">
          Current stock: {formatQuantity(item.stockMilli)} {item.unit}
        </Dialog.Description>
        <DialogScrollBody gap="3">
          <RadioGroup.Root
            value={mode}
            onValueChange={(selectedMode) => {
              setMode(selectedMode as "add" | "set");
              clearInvalid("quantity");
            }}
            aria-label={uiText.adjust.mode}
          >
            <RadioGroup.Item data-testid={TEST_IDS.addOption} value="add">
              {uiText.adjust.add}
            </RadioGroup.Item>
            <RadioGroup.Item data-testid={TEST_IDS.setOption} value="set">
              {uiText.adjust.set}
            </RadioGroup.Item>
          </RadioGroup.Root>
          <label>
            <Text as="div" size="2" weight="bold" mb="1">
              {uiText.adjust.quantity} ({item.unit})
            </Text>
            <TextField.Root
              data-testid={TEST_IDS.quantityInput}
              size="3"
              autoFocus
              inputMode="decimal"
              value={qty}
              placeholder={uiText.placeholders.item.adjustQuantity}
              {...invalidFieldProps(invalidField === "quantity", errorId)}
              onChange={(changeEvent) => {
                setQty(changeEvent.target.value);
                clearInvalid("quantity");
              }}
              onKeyDown={(keyboardEvent) => keyboardEvent.key === "Enter" && void save()}
            />
          </label>
          <label>
            <Text as="div" size="2" weight="bold" mb="1">
              {uiText.adjust.note}
            </Text>
            <TextArea
              data-testid={TEST_IDS.noteInput}
              size="3"
              maxLength={200}
              value={note}
              placeholder={uiText.placeholders.item.adjustNote}
              {...invalidFieldProps(invalidField === "note", errorId)}
              onChange={(changeEvent) => {
                setNote(changeEvent.target.value);
                clearInvalid("note");
              }}
            />
          </label>
        </DialogScrollBody>
        <Flex direction="column" gap="3">
          {error && (
            <StatusMessage
              id={errorId}
              testId={TEST_IDS.errorMessage}
              role="danger"
              label={uiText.status.error}
            >
              {error}
            </StatusMessage>
          )}
          <Flex gap="3" justify="end">
            <Button
              data-testid={TEST_IDS.cancelButton}
              variant="soft"
              color="gray"
              size="3"
              onClick={onClose}
            >
              {uiText.form.cancel}
            </Button>
            <Button
              data-testid={TEST_IDS.saveButton}
              size="3"
              onClick={() => void save()}
              loading={busy}
            >
              {uiText.adjust.save}
            </Button>
          </Flex>
        </Flex>
      </Dialog.Content>
      {pendingApproval && (
        <ApprovalPrompt
          requirement={pendingApproval}
          onApproved={(approvalId) => void save(approvalId)}
          onRejected={(rejectedReason) => {
            setPendingApproval(null);
            setError(rejectedReason);
          }}
          onCancel={() => setPendingApproval(null)}
        />
      )}
    </Dialog.Root>
  );
}
