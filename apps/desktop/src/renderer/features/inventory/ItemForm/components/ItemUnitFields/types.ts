import type { IItemFormFields } from "../../useItemFormFields";

export interface IItemUnitFieldsProps {
  fields: IItemFormFields;
  /** The unit is what the form refused: mark the field that holds it */
  isUnitInvalid?: boolean;
  errorId?: string;
}
