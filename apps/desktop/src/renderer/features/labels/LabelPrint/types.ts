export type LabelLayout = "sheet65" | "single";
export type LabelKind = "barcode" | "shelf";

export interface ILabelPrintProps {
  onClose: () => void;
  /** Done; the words say what happened */
  onDone: (summary: string) => void;
}
