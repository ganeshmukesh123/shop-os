import { useState } from "react";
import type { IItemImportPreview, IShadeImportPreview } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ImportKind } from "../../types";
import { usePreviewSelection } from "../usePreviewSelection";

export type IAnyPreview =
  { kind: "items"; preview: IItemImportPreview } | { kind: "shades"; preview: IShadeImportPreview };

async function previewFile(kind: ImportKind, filePath: string): Promise<IAnyPreview> {
  return kind === "items"
    ? { kind, preview: await call("import.items.preview", { filePath }) }
    : { kind, preview: await call("import.shades.preview", { filePath }) };
}

async function commitPreview(
  result: IAnyPreview,
  isExcluded: boolean,
  excludeKeys: string[] | undefined,
): Promise<string> {
  const input = {
    previewId: result.preview.previewId,
    ...(isExcluded ? { excludeErrorRows: true } : {}),
    ...(excludeKeys !== undefined ? { excludeKeys } : {}),
  };
  return result.kind === "items"
    ? itemsDone(await call("import.items.commit", input))
    : shadesDone(await call("import.shades.commit", input));
}

function canConfirmPreview(
  result: IAnyPreview | null,
  isExcluded: boolean,
  hasTable: boolean,
  tickedCount: number,
): boolean {
  const errorsHandled = Boolean(result) && (result!.preview.errors.length === 0 || isExcluded);
  return errorsHandled && (!hasTable || tickedCount > 0);
}

/** Choose a file, preview it with selectable rows, then confirm (spec 002 T080, spec 020 M5). */
export function useImportFile(onDone: (summary: string) => void) {
  const [kind, setKind] = useState<ImportKind>("items");
  const [result, setResult] = useState<IAnyPreview | null>(null);
  const [isExcluded, setIsExcluded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selection = usePreviewSelection(
    result?.preview.previewId ?? null,
    result?.preview.firstRows,
    result?.preview.rowsTotal,
  );

  const choose = async () => {
    try {
      const picked = await call("import.pickFile", {});
      if (!picked.path) return;
      setIsExcluded(false);
      setError(null);
      setResult(await previewFile(kind, picked.path));
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const confirm = async () => {
    if (!result) return;
    try {
      const excludeKeys = selection.hasTable ? await selection.resolveExcludeKeys() : undefined;
      onDone(await commitPreview(result, isExcluded, excludeKeys));
    } catch (caughtError) {
      setError(messageOf(caughtError));
    }
  };

  const canConfirm = canConfirmPreview(
    result,
    isExcluded,
    selection.hasTable,
    selection.tickedCount,
  );
  return {
    kind,
    setKind,
    result,
    selection,
    isExcluded,
    setIsExcluded,
    error,
    canConfirm,
    choose,
    confirm,
  };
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
