import { Button, Dialog, Flex, Table, Text } from "@radix-ui/themes";
import type { IHeldBill } from "@shopos/core";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { LAYOUT } from "../../../shared/constants/layout";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import type { IBillForm } from "../billForm";
import { HELD_BILLS_TEST_IDS as TEST_IDS } from "./constants";

interface IHeldBillsDialogProps {
  open: boolean;
  heldBills: readonly IHeldBill[];
  onRecall: (id: string) => void;
  onClose: () => void;
}

function lineCountOf(payload: unknown): number {
  const form = payload as Partial<IBillForm> | null;
  return Array.isArray(form?.draft?.lines) ? form.draft.lines.length : 0;
}

/** Per-counter held bills list with one-click recall (F4, spec 003 T029). */
export function HeldBillsDialog({ open, heldBills, onRecall, onClose }: IHeldBillsDialogProps) {
  const text = uiText.advancedBilling.heldBills;
  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <Dialog.Content
        data-testid={TEST_IDS.dialog}
        maxWidth={LAYOUT.restoreDialogWidth}
        className={DIALOG_FIXED_ENDS_CLASS}
      >
        <Dialog.Title>{text.title}</Dialog.Title>
        <DialogScrollBody>
          {heldBills.length === 0 ? (
            <Text data-testid={TEST_IDS.emptyText} size="2" color="gray">
              {text.empty}
            </Text>
          ) : (
            <Table.Root variant="surface" size="2">
              <Table.Body>
                {heldBills.map((entry) => (
                  <Table.Row key={entry.id} data-testid={TEST_IDS.row} align="center">
                    <Table.RowHeaderCell>
                      <Text weight="bold">{entry.label ?? text.walkInLabel}</Text>
                    </Table.RowHeaderCell>
                    <Table.Cell>
                      <Text size="2" color="gray">
                        {fillText(text.linesCount, { count: lineCountOf(entry.payload) })}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="2" color="gray">
                        {new Date(entry.heldAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Text>
                    </Table.Cell>
                    <Table.Cell justify="end">
                      <Button
                        data-testid={TEST_IDS.recallButton}
                        type="button"
                        size="2"
                        onClick={() => onRecall(entry.id)}
                      >
                        {text.recallButton}
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          )}
        </DialogScrollBody>
        <Flex justify="end" mt="3">
          <Button
            data-testid={TEST_IDS.closeButton}
            type="button"
            variant="soft"
            color="gray"
            onClick={onClose}
          >
            {text.close}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
