import type { ImportKind } from "../../types";

export interface IImportSourceProps {
  kind: ImportKind;
  onKind: (kind: ImportKind) => void;
  onChoose: () => void;
}
