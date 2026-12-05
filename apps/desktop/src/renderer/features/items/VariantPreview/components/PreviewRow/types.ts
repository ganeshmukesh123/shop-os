import type { IVariantPreviewProps } from "../../types";

export type IPreviewRowProps = Omit<IVariantPreviewProps, "rows"> & {
  row: IVariantPreviewProps["rows"][number];
};
