import type { Item } from "@shopos/core";
import type { ItemFormField } from "../validateItemForm";

export interface IItemFormSave {
  /** Plain sentences for the cashier: what to fix, or why the save failed. */
  errors: string[];
  /** Fields to mark invalid: those still wrong, while a refusal is shown. */
  invalidFields: ItemFormField[];
  /** Existing items with the same name; saving is blocked until the name is changed. */
  duplicateItems: Item[];
  isBusy: boolean;
  save: () => Promise<void>;
}
