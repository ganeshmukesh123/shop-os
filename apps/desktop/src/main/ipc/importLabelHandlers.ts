import {
  importCommitInput,
  importPreviewInput,
  importPreviewRowsInput,
  labelsExportPdfInput,
  labelsPrintInput,
  type IImportLabelCommandMap,
} from "@shopos/core";
import { cmd, none } from "./command";
import type { Handlers, IServices, IShell } from "./handlers";

/** import.* and labels.* (spec 002 T078); the file dialog goes through the injected shell. */
export function createImportLabelHandlers(
  { imports, labels }: IServices,
  shell: IShell,
): Pick<Handlers, keyof IImportLabelCommandMap> {
  return {
    "import.pickFile": cmd<"import.pickFile">(none(), async () => ({
      path: await shell.pickImportFile(),
    })),
    "import.preview.rows": cmd<"import.preview.rows">(importPreviewRowsInput, (input) =>
      imports.getPreviewRows(input),
    ),
    "import.items.preview": cmd<"import.items.preview">(importPreviewInput, (input) =>
      imports.previewItems(input),
    ),
    "import.items.commit": cmd<"import.items.commit">(importCommitInput, (input) =>
      imports.commitItems(input),
    ),
    "import.shades.preview": cmd<"import.shades.preview">(importPreviewInput, (input) =>
      imports.previewShades(input),
    ),
    "import.shades.commit": cmd<"import.shades.commit">(importCommitInput, (input) =>
      imports.commitShades(input),
    ),
    "labels.exportPdf": cmd<"labels.exportPdf">(labelsExportPdfInput, (input) =>
      labels.exportPdf(input),
    ),
    "labels.print": cmd<"labels.print">(labelsPrintInput, (input) => labels.print(input)),
  };
}
