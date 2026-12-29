import { useState } from "react";
import type { IItemImportPreview, IShadeImportPreview } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import type { ImportKind } from "../../types";
import { isPreviewExpiredError } from "../usePreviewPaging";
import { usePreviewSelection, type IPreviewSelectionInput } from "../usePreviewSelection";

export type IAnyPreview =
  { kind: "items"; preview: IItemImportPreview } | { kind: "shades"; preview: IShadeImportPreview };

interface IImportErrorState {
  message: string | null;
  isExpired: boolean;
}

const NO_ERROR: IImportErrorState = { message: null, isExpired: false };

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

function selectionInputFrom(result: IAnyPreview | null): IPreviewSelectionInput {
  return {
    previewId: result?.preview.previewId ?? null,
    firstRows: result?.preview.firstRows,
    rowsTotal: result?.preview.rowsTotal,
    selectableCount: result?.preview.selectableCount,
    defaultSelectedCount: result?.preview.defaultSelectedCount,
  };
}

function canConfirmPreview(
  result: IAnyPreview | null,
  isExcluded: boolean,
  selection: Pick<
    ReturnType<typeof usePreviewSelection>,
    "hasTable" | "tickedCount" | "isPreviewExpired"
  >,
  isErrorExpired: boolean,
): boolean {
  const errorsHandled = Boolean(result) && (result!.preview.errors.length === 0 || isExcluded);
  const isExpired = selection.isPreviewExpired || isErrorExpired;
  return errorsHandled && !isExpired && (!selection.hasTable || selection.tickedCount > 0);
}

async function pickAndPreviewFile(
  kind: ImportKind,
  onReset: () => void,
  onLoaded: (preview: IAnyPreview) => void,
  onError: (state: IImportErrorState) => void,
): Promise<void> {
  try {
    const picked = await call("import.pickFile", {});
    if (!picked.path) return;
    onReset();
    onLoaded(await previewFile(kind, picked.path));
  } catch (caughtError) {
    onError({ message: messageOf(caughtError), isExpired: false });
  }
}

async function confirmAndCommit(params: {
  result: IAnyPreview;
  isExcluded: boolean;
  hasTable: boolean;
  resolveExcludeKeys: () => Promise<string[]>;
  onDone: (summary: string) => void;
  onError: (state: IImportErrorState) => void;
}): Promise<void> {
  try {
    const excludeKeys = params.hasTable ? await params.resolveExcludeKeys() : undefined;
    params.onDone(await commitPreview(params.result, params.isExcluded, excludeKeys));
  } catch (caughtError) {
    params.onError({
      message: messageOf(caughtError),
      isExpired: isPreviewExpiredError(caughtError),
    });
  }
}

/** Choose a file, preview it with selectable rows, then confirm (spec 002 T080, spec 020 M5). */
export function useImportFile(onDone: (summary: string) => void) {
  const [kind, setKind] = useState<ImportKind>("items");
  const [result, setResult] = useState<IAnyPreview | null>(null);
  const [isExcluded, setIsExcluded] = useState(false);
  const [errorState, setErrorState] = useState<IImportErrorState>(NO_ERROR);
  const selection = usePreviewSelection(selectionInputFrom(result));

  const resetOnPick = () => {
    setIsExcluded(false);
    setErrorState(NO_ERROR);
  };
  const choose = () => pickAndPreviewFile(kind, resetOnPick, setResult, setErrorState);
  const confirm = async () => {
    if (!result) return;
    await confirmAndCommit({
      result,
      isExcluded,
      hasTable: selection.hasTable,
      resolveExcludeKeys: selection.resolveExcludeKeys,
      onDone,
      onError: setErrorState,
    });
  };
  const canConfirm = canConfirmPreview(result, isExcluded, selection, errorState.isExpired);
  return {
    kind,
    setKind,
    result,
    selection,
    isExcluded,
    setIsExcluded,
    error: errorState.message,
    isErrorExpired: errorState.isExpired,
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
