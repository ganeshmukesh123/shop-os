import type { IChargeRowIssues, IChargeRowText } from "../../chargeRows";

export interface IChargeRowProps {
  row: IChargeRowText;
  /** Which boxes in this row the last Save refused */
  issues: IChargeRowIssues;
  /** The DOM id of the form's validation message for aria-describedby */
  errorId: string;
  onChange: (patch: Partial<IChargeRowText>) => void;
  onRemove: () => void;
}
