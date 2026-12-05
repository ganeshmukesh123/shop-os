import type { IAnyPreview } from "../../hooks/useImportFile";

export interface IPreviewResultProps {
  result: IAnyPreview;
  isExcluded: boolean;
  onExclude: (isExcluded: boolean) => void;
}
