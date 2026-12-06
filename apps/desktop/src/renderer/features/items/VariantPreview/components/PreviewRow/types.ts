import type { IVariantPreviewProps } from "../../types";

export type IPreviewRowProps = Omit<IVariantPreviewProps, "rows"> & {
  row: IVariantPreviewProps["rows"][number];
};

export interface IPreviewCellProps {
  label: string;
  placeholder: string;
  value: string;
  isDisabled: boolean;
  onChange: (value: string) => void;
  /** Set while the box is wrong: the id of the message that says why */
  errorId?: string;
}
