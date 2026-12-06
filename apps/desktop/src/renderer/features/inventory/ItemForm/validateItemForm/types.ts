export interface IItemFormValues {
  name: string;
  /** The unit as it will be saved: the chosen one, or the custom name typed in. */
  unit: string;
  priceText: string;
  openingText: string;
  allowsDecimal: boolean;
  isEditing: boolean;
}

/** A field of the item form that can be wrong. */
export type ItemFormField = "name" | "unit" | "price" | "opening";

export interface IItemFormValidation {
  /** Plain sentences, in the order the fields appear; empty when the form can be saved. */
  errors: string[];
  /** The fields those sentences are about, in the order the fields appear. */
  invalidFields: ItemFormField[];
  /** The price in paise, or null when it could not be read. */
  pricePaise: number | null;
  /** The opening stock in thousandths of the unit; 0 when none was given or when editing. */
  openingQtyMilli: number;
}
