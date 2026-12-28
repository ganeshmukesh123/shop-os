import type { IUnit, IUnitConversion } from "@shopos/core";
import type { IConversionRow, IConversionRowIssues } from "./useUnitConversions";

export interface IUnitConversionsProps {
  variantId: string;
  /** The variant's own unit, never offered as an alternate */
  baseUnit: string;
  units: readonly IUnit[];
  conversions: readonly IUnitConversion[];
}

export interface IConversionRowFieldsProps {
  row: IConversionRow;
  /** What the last Save refused in this row */
  issues: IConversionRowIssues;
  /** The DOM id of the form's validation message for aria-describedby */
  errorId: string;
  baseUnit: string;
  unitOptions: readonly IUnit[];
  onUnit: (uomCode: string) => void;
  onHolds: (holdsText: string) => void;
  onRemove: () => void;
}
