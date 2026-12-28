import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Button, Dialog } from "@radix-ui/themes";
import { formatRupees } from "@shopos/core";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import type { IBarcodeChooserProps } from "./types";
import { BARCODE_CHOOSER_TEST_IDS as TEST_IDS } from "./constants";

/** One scanned code on two or more items: the cashier picks the one being sold (EC-07, T052). */
export function BarcodeChooser({ code, items, onChoose, onClose }: IBarcodeChooserProps) {
  const text = uiText.bill.barcode;
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth="480px"
      >
        <Dialog.Title>{fillText(text.title, { code })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DialogScrollBody gap="2">
          {items.map((item, itemIndex) => (
            <Button
              data-testid={TEST_IDS.itemButton}
              key={item.id}
              size="3"
              variant="soft"
              autoFocus={itemIndex === 0}
              onClick={() => onChoose(item)}
            >
              {item.name}: {formatRupees(item.pricePaise)}
            </Button>
          ))}
        </DialogScrollBody>
      </Dialog.Content>
    </Dialog.Root>
  );
}
