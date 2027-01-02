import {
  DIALOG_FIXED_ENDS_CLASS,
  DialogScrollBody,
} from "../../../shared/components/DialogScrollBody";
import { Dialog } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { ImportActions } from "./components/ImportActions";
import { ImportSource } from "./components/ImportSource";
import { PreviewResult } from "./components/PreviewResult";
import { PreviewTable } from "./components/PreviewTable";
import { useImportFile } from "./hooks/useImportFile";
import type { IImportPreviewProps } from "./types";
import { IMPORT_PREVIEW_TEST_IDS as TEST_IDS } from "./constants";

function PreviewBody({ file }: { file: ReturnType<typeof useImportFile> }) {
  const { selection } = file;
  return (
    <DialogScrollBody gap="4">
      <ImportSource kind={file.kind} onKind={file.setKind} onChoose={() => void file.choose()} />
      {file.result && (
        <PreviewResult
          result={file.result}
          isExcluded={file.isExcluded}
          onExclude={file.setIsExcluded}
        />
      )}
      {selection.hasTable && (
        <PreviewTable
          rows={selection.pageRows}
          rowsTotal={selection.rowsTotal}
          pageOffset={selection.pageOffset}
          pageError={selection.pageError}
          isPreviewExpired={selection.isPreviewExpired}
          isRowChecked={selection.isRowChecked}
          onToggleRow={selection.toggleRow}
          onSelectAll={selection.selectAll}
          onClearAll={selection.clearAll}
          onPageChange={(nextOffset) => void selection.goToOffset(nextOffset)}
          onReopenFile={() => void file.choose()}
        />
      )}
    </DialogScrollBody>
  );
}

/** Import items or shades from a file: preview & pick rows first, save on confirm (002 T080, 020 M5). */
export function ImportPreview({ onClose, onDone }: IImportPreviewProps) {
  const text = uiText.importFile;
  const file = useImportFile(onDone);
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content
        className={DIALOG_FIXED_ENDS_CLASS}
        data-testid={TEST_IDS.dialog}
        maxWidth="760px"
      >
        <Dialog.Title>{text.title}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <PreviewBody file={file} />
        <ImportActions
          error={file.error}
          isErrorExpired={file.isErrorExpired}
          canConfirm={file.canConfirm}
          selectedCount={file.selection.hasTable ? file.selection.tickedCount : undefined}
          onClose={onClose}
          onConfirm={() => void file.confirm()}
          onReopenFile={() => void file.choose()}
        />
      </Dialog.Content>
    </Dialog.Root>
  );
}
