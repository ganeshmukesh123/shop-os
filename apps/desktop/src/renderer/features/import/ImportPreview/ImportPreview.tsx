import { Dialog, Flex } from "@radix-ui/themes";
import { uiText } from "../../../shared/text/strings";
import { ImportActions } from "./components/ImportActions";
import { ImportSource } from "./components/ImportSource";
import { PreviewResult } from "./components/PreviewResult";
import { useImportFile } from "./hooks/useImportFile";
import type { IImportPreviewProps } from "./types";
import { IMPORT_PREVIEW_TEST_IDS as TEST_IDS } from "./constants";

/** Import items or shades from a file: preview first, save on confirm (spec 002 T080, FR-011). */
export function ImportPreview({ onClose, onDone }: IImportPreviewProps) {
  const text = uiText.importFile;
  const file = useImportFile(onDone);
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Content data-testid={TEST_IDS.dialog} maxWidth="760px">
        <Dialog.Title>{text.title}</Dialog.Title>
        <Dialog.Description size="2" mb="3">
          {text.description}
        </Dialog.Description>
        <Flex direction="column" gap="4">
          <ImportSource
            kind={file.kind}
            onKind={file.setKind}
            onChoose={() => void file.choose()}
          />
          {file.result && (
            <PreviewResult
              result={file.result}
              isExcluded={file.isExcluded}
              onExclude={file.setIsExcluded}
            />
          )}
          <ImportActions
            error={file.error}
            canConfirm={file.canConfirm}
            onClose={onClose}
            onConfirm={() => void file.confirm()}
          />
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  );
}
