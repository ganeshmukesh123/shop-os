import type {
  IItemImportPreview,
  IShadeImportPreview,
  ImportCommitInput,
  ImportPreviewInput,
} from "./importCommands";
import type { LabelsExportPdfInput, LabelsPrintInput } from "../labels/labelCommands";

type NoInput = Record<string, never>;

/** The US4 commands of spec 002 (contracts "Import and labels"), and the import file picker. */
export interface IImportLabelCommandMap {
  /** Not in the contract: the file dialog for an import, like 001's system pickers */
  "import.pickFile": [NoInput, { path: string | null }];
  "import.items.preview": [ImportPreviewInput, IItemImportPreview];
  "import.items.commit": [ImportCommitInput, { familiesCreated: number; variantsCreated: number }];
  "import.shades.preview": [ImportPreviewInput, IShadeImportPreview];
  "import.shades.commit": [ImportCommitInput, { shadesCreated: number; formulasCreated: number }];
  "labels.exportPdf": [LabelsExportPdfInput, { filePath: string }];
  "labels.print": [LabelsPrintInput, { printed: number }];
}

export const IMPORT_LABEL_COMMAND_NAMES = [
  "import.pickFile",
  "import.items.preview",
  "import.items.commit",
  "import.shades.preview",
  "import.shades.commit",
  "labels.exportPdf",
  "labels.print",
] as const satisfies readonly (keyof IImportLabelCommandMap)[];
