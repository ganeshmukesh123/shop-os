import { Button, Flex, SegmentedControl } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { ImportKind } from "../../types";
import type { IImportSourceProps } from "./types";
import { IMPORT_SOURCE_TEST_IDS as TEST_IDS } from "./constants";

/** Items or shades, and Choose file (spec 002 T080). */
export function ImportSource({ kind, onKind, onChoose }: IImportSourceProps) {
  const text = uiText.importFile;
  return (
    <Flex gap="3" align="center" wrap="wrap">
      <SegmentedControl.Root
        aria-label={text.kindLabel}
        value={kind}
        onValueChange={(value) => onKind(value as ImportKind)}
      >
        <SegmentedControl.Item value="items">{text.kinds.items}</SegmentedControl.Item>
        <SegmentedControl.Item data-testid={TEST_IDS.shadesOption} value="shades">
          {text.kinds.shades}
        </SegmentedControl.Item>
      </SegmentedControl.Root>
      <Button data-testid={TEST_IDS.chooseFileButton} size="3" variant="soft" onClick={onChoose}>
        {text.chooseFile}
      </Button>
    </Flex>
  );
}
