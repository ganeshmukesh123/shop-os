import type { IPreviewRow, IPreviewRowIssues } from "../FamilyForm/useFamilyForm";

export interface IVariantPreviewProps {
  rows: readonly IPreviewRow[];
  /** The unit the opening stock is counted in, shown in each row's label */
  unit: string;
  /** The boxes a refused save found wrong, by row signature */
  issues?: Record<string, IPreviewRowIssues>;
  /** The id of the message those boxes point at */
  errorId?: string;
  onToggle: (axisSignature: string) => void;
  onPrice: (axisSignature: string, priceText: string) => void;
  onOpening: (axisSignature: string, openingText: string) => void;
  onHsn: (axisSignature: string, hsnText: string) => void;
}
