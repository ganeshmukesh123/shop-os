import type { IItem } from "@shopos/core";

export interface IBarcodeChooserProps {
  code: string;
  items: readonly IItem[];
  onChoose: (item: IItem) => void;
  onClose: () => void;
}
