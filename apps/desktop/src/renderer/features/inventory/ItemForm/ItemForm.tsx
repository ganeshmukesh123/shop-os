import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Button, Dialog, Flex, Text, TextField } from "@radix-ui/themes";
import { formatQuantity } from "@shopos/core";
import { invalidFieldProps } from "../../../shared/forms/invalidFieldProps";
import { useReturnFocus } from "../../../shared/hooks/useReturnFocus";
import { uiText } from "../../../shared/text/strings";
import { ItemFormMessages } from "./components/ItemFormMessages";
import { ItemUnitFields } from "./components/ItemUnitFields";
import { ITEM_FORM_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemFormProps } from "./types";
import { useItemFormFields } from "./useItemFormFields";
import { useItemFormSave } from "./useItemFormSave";
import type { ItemFormField } from "./validateItemForm";

/** Add (no `item`) or edit an item. Duplicate names are listed and block saving until renamed. */
export function ItemForm({ item, onClose, onDone }: IItemFormProps) {
  const fields = useItemFormFields(item);
  const {
    errors,
    errorsId,
    duplicateId,
    invalidFields,
    isDuplicateName,
    duplicateItems,
    isBusy,
    save,
  } = useItemFormSave(fields, item, onDone);
  const marksOf = (field: ItemFormField) =>
    invalidFieldProps(invalidFields.includes(field), errorsId);
  const nameMarks = isDuplicateName ? invalidFieldProps(true, duplicateId) : marksOf("name");
  const { isEditing } = fields;
  const returnFocus = useReturnFocus();

  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        onCloseAutoFocus={returnFocus}
        data-testid={TEST_IDS.dialog}
        maxWidth="520px"
      >
        <Dialog.Title>{isEditing ? uiText.form.editTitle : uiText.form.addTitle}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          Fields marked * are required.
        </Dialog.Description>
        <DialogScrollBody>
          <Flex
            direction="column"
            gap="3"
            onKeyDown={(keyboardEvent) => {
              if (
                keyboardEvent.key === "Enter" &&
                (keyboardEvent.target as HTMLElement).tagName === "INPUT"
              )
                void save();
            }}
          >
            <label>
              <Text as="div" size="2" weight="bold" mb="1">
                {uiText.form.name} *
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.itemNameInput}
                size="3"
                autoFocus
                maxLength={120}
                value={fields.name}
                placeholder={uiText.placeholders.item.name}
                {...nameMarks}
                onChange={(changeEvent) => fields.setName(changeEvent.target.value)}
              />
            </label>
            <ItemUnitFields
              fields={fields}
              isUnitInvalid={invalidFields.includes("unit")}
              errorId={errorsId}
            />
            <label>
              <Text as="div" size="2" weight="bold" mb="1">
                {uiText.form.price} *
              </Text>
              <TextField.Root
                data-testid={TEST_IDS.sellingPriceInput}
                size="3"
                inputMode="decimal"
                value={fields.priceText}
                placeholder={uiText.placeholders.item.price}
                {...marksOf("price")}
                onChange={(changeEvent) => fields.setPriceText(changeEvent.target.value)}
              />
            </label>
            {!isEditing && (
              <label>
                <Text as="div" size="2" weight="bold" mb="1">
                  {uiText.form.opening}
                </Text>
                <TextField.Root
                  data-testid={TEST_IDS.openingQuantityInput}
                  size="3"
                  inputMode="decimal"
                  value={fields.openingText}
                  onChange={(changeEvent) => fields.setOpeningText(changeEvent.target.value)}
                  placeholder="0"
                  {...marksOf("opening")}
                />
              </label>
            )}
            {item && (
              <Text data-testid={TEST_IDS.currentStockText} size="2" color="gray">
                Current stock {formatQuantity(item.stockMilli)} {item.unit}. Use “
                {uiText.items.adjust}” to change stock.
              </Text>
            )}
          </Flex>
        </DialogScrollBody>
        <Flex direction="column" gap="3">
          <ItemFormMessages
            errors={errors}
            errorsId={errorsId}
            duplicateItems={duplicateItems}
            duplicateId={duplicateId}
          />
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
              loading={isBusy}
            >
              {uiText.form.save}
            </Button>
          </Flex>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
