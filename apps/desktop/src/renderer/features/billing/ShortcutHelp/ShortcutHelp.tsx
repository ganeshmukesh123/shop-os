import { Button, Dialog, Flex, Kbd, Table } from "@radix-ui/themes";
import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { LAYOUT } from "../../../shared/constants/layout";
import { uiText } from "../../../shared/text/strings";
import { BILLING_SHORTCUTS } from "../shortcuts";
import { SHORTCUT_HELP_TEST_IDS as TEST_IDS } from "./constants";

interface IShortcutHelpProps {
  open: boolean;
  onClose: () => void;
}

/** Counter keyboard shortcut reference dialog (F1, spec 003 T027). Driven directly by BILLING_SHORTCUTS. */
export function ShortcutHelp({ open, onClose }: IShortcutHelpProps) {
  const text = uiText.advancedBilling.shortcuts;
  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <Dialog.Content
        data-testid={TEST_IDS.dialog}
        maxWidth={LAYOUT.pageNarrow}
        className={DIALOG_FIXED_ENDS_CLASS}
      >
        <Dialog.Title>{text.title}</Dialog.Title>
        <DialogScrollBody>
          <Table.Root variant="surface" size="2">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell>{text.keyColumn}</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>{text.actionColumn}</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell>{text.whenColumn}</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {BILLING_SHORTCUTS.map((shortcut) => (
                <Table.Row key={shortcut.id} data-testid={TEST_IDS.row}>
                  <Table.RowHeaderCell>
                    <Kbd>{shortcut.keyLabel}</Kbd>
                  </Table.RowHeaderCell>
                  <Table.Cell>{shortcut.action}</Table.Cell>
                  <Table.Cell>{shortcut.worksWhen}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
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
