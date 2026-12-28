import { useId, useRef, useState } from "react";
import type { IItem } from "@shopos/core";
import { ApiError, call, messageOf } from "../../../../shared/api/api";
import { useToast } from "../../../../shared/components/Toast";
import { fillText } from "../../../../shared/text/fillText";
import { uiText } from "../../../../shared/text/strings";
import { validateItemForm, type IItemFormValues, type ItemFormField } from "../validateItemForm";
import type { IItemFormFields } from "../useItemFormFields";
import type { IItemFormSave } from "./types";

interface IItemToSend {
  name: string;
  unit: string;
  allowsDecimal: boolean;
  pricePaise: number;
  openingQtyMilli: number;
}

/** Updates the item being edited, or creates a new one with its opening stock. */
async function sendItem(item: IItem | undefined, itemToSend: IItemToSend): Promise<void> {
  const { name, unit, pricePaise } = itemToSend;
  if (item) {
    await call("items.update", { id: item.id, name, unit, pricePaise });
    return;
  }
  await call("items.create", itemToSend);
}

/** What is typed, as validateItemForm reads it. */
const valuesOf = (fields: IItemFormFields): IItemFormValues => ({
  name: fields.name,
  unit: fields.unit,
  priceText: fields.priceText,
  openingText: fields.openingText,
  allowsDecimal: fields.allowsDecimal,
  isEditing: fields.isEditing,
});

/** Checks the form, then creates or updates the item; a duplicate name lists the existing items. */
export function useItemFormSave(
  fields: IItemFormFields,
  item: IItem | undefined,
  onDone: () => void,
): IItemFormSave {
  const errorsId = useId();
  const duplicateId = useId();
  const toast = useToast();
  const [errors, setErrors] = useState<string[]>([]);
  const [refusedFields, setRefusedFields] = useState<ItemFormField[]>([]);
  const [duplicateItems, setDuplicateItems] = useState<IItem[]>([]);
  const [duplicateName, setDuplicateName] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  // State updates only on the next render, so a second Enter in the same moment would still see
  // isBusy false; the ref blocks it at once.
  const isSaveRunning = useRef(false);

  async function save() {
    if (isSaveRunning.current) {
      return;
    }
    isSaveRunning.current = true;
    try {
      await validateAndSend();
    } finally {
      isSaveRunning.current = false;
    }
  }

  async function validateAndSend() {
    const { name, unit, allowsDecimal } = fields;
    const {
      errors: foundErrors,
      invalidFields: foundInvalid,
      pricePaise,
      openingQtyMilli,
    } = validateItemForm(valuesOf(fields));
    setErrors(foundErrors);
    setRefusedFields(foundInvalid);
    setDuplicateItems([]);
    setDuplicateName(null);
    if (foundErrors.length || pricePaise === null) return;
    setIsBusy(true);
    try {
      await sendItem(item, { name: name.trim(), unit, allowsDecimal, pricePaise, openingQtyMilli });
      toast("success", fillText(uiText.form.saved, { name: name.trim() }));
      onDone();
    } catch (caughtError) {
      if (caughtError instanceof ApiError && caughtError.code === "DUPLICATE_NAME") {
        setDuplicateItems(caughtError.details as IItem[]);
        setDuplicateName(name.trim());
      } else {
        setErrors([messageOf(caughtError)]);
      }
    } finally {
      setIsBusy(false);
    }
  }

  // Only fields refused on Save stay marked, and each unmarks as soon as it is fixed.
  const currentInvalid =
    refusedFields.length > 0 ? validateItemForm(valuesOf(fields)).invalidFields : [];
  const invalidFields = refusedFields.filter((field) => currentInvalid.includes(field));
  const isDuplicateName =
    duplicateItems.length > 0 && duplicateName !== null && fields.name.trim() === duplicateName;
  return {
    errors,
    errorsId,
    duplicateId,
    invalidFields,
    isDuplicateName,
    duplicateItems,
    isBusy,
    save,
  };
}
