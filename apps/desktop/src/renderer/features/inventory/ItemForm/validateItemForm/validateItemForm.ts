import { parseQuantity, parseRupees } from "@shopos/core";
import { fillText } from "../../../../shared/text/fillText";
import { uiText } from "../../../../shared/text/strings";
import type { IItemFormValidation, IItemFormValues, ItemFormField } from "./types";

const MAX_UNIT_LENGTH = 20;
const WHOLE_UNIT_MILLI = 1000;

type Refuse = (field: ItemFormField, message: string) => void;

function readOpeningQuantity(openingText: string, refuse: Refuse): number {
  if (openingText.trim() === "") return 0;
  const openingQtyMilli = parseQuantity(openingText);
  if (openingQtyMilli !== null) return openingQtyMilli;
  refuse("opening", uiText.form.openingInvalid);
  return 0;
}

/** Checks what was typed into the item form and reads the price and the opening stock. */
export function validateItemForm(values: IItemFormValues): IItemFormValidation {
  const errors: string[] = [];
  const invalidFields = new Set<ItemFormField>();
  const refuse: Refuse = (field, message) => {
    errors.push(message);
    invalidFields.add(field);
  };
  if (!values.name.trim()) refuse("name", uiText.form.nameRequired);
  if (!values.unit) refuse("unit", uiText.form.unitRequired);
  if (values.unit.length > MAX_UNIT_LENGTH)
    refuse("unit", fillText(uiText.form.unitTooLong, { maxLength: MAX_UNIT_LENGTH }));
  const pricePaise = parseRupees(values.priceText);
  if (pricePaise === null) refuse("price", uiText.form.priceInvalid);
  const openingQtyMilli = values.isEditing ? 0 : readOpeningQuantity(values.openingText, refuse);
  if (!values.isEditing && !values.allowsDecimal && openingQtyMilli % WHOLE_UNIT_MILLI !== 0)
    refuse("opening", uiText.form.wholeNumbersOnly);
  return { errors, invalidFields: [...invalidFields], pricePaise, openingQtyMilli };
}
