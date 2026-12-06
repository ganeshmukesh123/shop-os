import type { IChargeRowText } from "../../chargeRows";

export interface IChargeRowProps {
  row: IChargeRowText;
  /** The row is what Save refused: mark the box that is wrong */
  isRefused: boolean;
  onChange: (patch: Partial<IChargeRowText>) => void;
  onRemove: () => void;
}
