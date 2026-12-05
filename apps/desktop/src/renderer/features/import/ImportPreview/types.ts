export type ImportKind = "items" | "shades";

export interface IImportPreviewProps {
  onClose: () => void;
  /** The import was saved; the words say what was added */
  onDone: (summary: string) => void;
}
