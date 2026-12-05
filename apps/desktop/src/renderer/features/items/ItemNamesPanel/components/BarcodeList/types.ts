import type { IBarcode } from "@shopos/core";

export type IEditedCode = Pick<IBarcode, "code" | "source">;

export interface IBarcodeListProps {
  codes: readonly IEditedCode[];
  isDisabled: boolean;
  onChange: (codes: IEditedCode[]) => void;
}
