import type { IItem } from "@shopos/core";
import type { ItemFormField } from "../validateItemForm";

export interface IItemFormSave {
  /** Plain sentences for the cashier: what to fix, or why the save failed. */
  errors: string[];
  /** Per-instance id for the validation error list. */
  errorsId: string;
  /** Per-instance id for the duplicate-name warning banner. */
  duplicateId: string;
  /** Fields to mark invalid: only fields refused on Save that are still wrong. */
  invalidFields: ItemFormField[];
  /** True while the server's DUPLICATE_NAME refusal still applies to the typed name. */
  isDuplicateName: boolean;
  /** Existing items with the same name; saving is blocked until the name is changed. */
  duplicateItems: IItem[];
  isBusy: boolean;
  save: () => Promise<void>;
}
