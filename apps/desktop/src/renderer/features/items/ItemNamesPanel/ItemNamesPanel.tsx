import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Button, Dialog, Flex } from "@radix-ui/themes";
import { fillText } from "../../../shared/text/fillText";
import { uiText } from "../../../shared/text/strings";
import { BarcodeList } from "./components/BarcodeList";
import { CodeMessages } from "./components/CodeMessages";
import { SearchNameList } from "./components/SearchNameList";
import { useItemCodes } from "./hooks/useItemCodes";
import type { IItemNamesPanelProps } from "./types";
import { ITEM_NAMES_PANEL_TEST_IDS as TEST_IDS } from "./constants";

interface IItemNamesFooterProps {
  shared: readonly string[];
  error: string | null;
  isEditable: boolean;
  onClose: () => void;
  onSave: () => void;
}

function ItemNamesFooter({ shared, error, isEditable, onClose, onSave }: IItemNamesFooterProps) {
  return (
    <Flex direction="column" gap="3">
      <CodeMessages shared={shared} error={error} />
      <Flex gap="3" justify="end">
        <Button size="3" variant="soft" color="gray" onClick={onClose}>
          {uiText.common.close}
        </Button>
        <Button data-testid={TEST_IDS.saveButton} size="3" disabled={!isEditable} onClick={onSave}>
          {uiText.names.save}
        </Button>
      </Flex>
    </Flex>
  );
}

/** An item's search names and barcodes (spec 002 T049); a shared code is said after saving. */
export function ItemNamesPanel({ item, onClose }: IItemNamesPanelProps) {
  const text = uiText.names;
  const codes = useItemCodes(item, onClose);
  const shared = codes.sharedWith.map((share) =>
    fillText(text.sharedWith, { code: share.code, items: share.displayName }),
  );
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content className={DIALOG_FIXED_ENDS_CLASS} maxWidth="560px">
        <Dialog.Title>{fillText(text.title, { item: item.name })}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <DialogScrollBody gap="4">
          <SearchNameList
            names={codes.names}
            isDisabled={!codes.isEditable}
            onChange={codes.setNames}
          />
          <BarcodeList
            codes={codes.codes}
            isDisabled={!codes.isEditable}
            onChange={codes.setCodes}
          />
        </DialogScrollBody>
        <ItemNamesFooter
          shared={shared}
          error={codes.error}
          isEditable={codes.isEditable}
          onClose={onClose}
          onSave={() => void codes.save()}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
