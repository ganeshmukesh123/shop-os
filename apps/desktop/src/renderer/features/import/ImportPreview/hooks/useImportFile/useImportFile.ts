import { useState } from "react";
import type { IItemImportPreview, IShadeImportPreview } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ImportKind } from "../../types";

export type IAnyPreview =
  { kind: "items"; preview: IItemImportPreview } | { kind: "shades"; preview: IShadeImportPreview };

/** Choose a file, preview it with nothing saved, then confirm (spec 002 T080). */
export function useImportFile(onDone: (summary: string) => void) {
  const [kind, setKind] = useState<ImportKind>("items");
  const [result, setResult] = useState<IAnyPreview | null>(null);
  const [isExcluded, setIsExcluded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async () => {
    try {
      const picked = await call("import.pickFile", {});
      if (!picked.path) return;
      setIsExcluded(false);
      setError(null);
      setResult(
        kind === "items"
          ? { kind, preview: await call("import.items.preview", { filePath: picked.path }) }
          : { kind, preview: await call("import.shades.preview", { filePath: picked.path }) },
      );
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const confirm = async () => {
    if (!result) return;
    const input = {
      previewId: result.preview.previewId,
      ...(isExcluded ? { excludeErrorRows: true } : {}),
    };
    try {
      onDone(
        result.kind === "items"
          ? itemsDone(await call("import.items.commit", input))
          : shadesDone(await call("import.shades.commit", input)),
      );
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const canConfirm = Boolean(result) && (result!.preview.errors.length === 0 || isExcluded);
  return { kind, setKind, result, isExcluded, setIsExcluded, error, canConfirm, choose, confirm };
}

const itemsDone = (done: { familiesCreated: number; variantsCreated: number }) =>
  fillText(uiText.importFile.doneItems, {
    families: done.familiesCreated,
    items: done.variantsCreated,
  });

const shadesDone = (done: { shadesCreated: number; formulasCreated: number }) =>
  fillText(uiText.importFile.doneShades, {
    shades: done.shadesCreated,
    formulas: done.formulasCreated,
  });
