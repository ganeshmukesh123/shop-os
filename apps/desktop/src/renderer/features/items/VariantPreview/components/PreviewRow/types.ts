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
}
