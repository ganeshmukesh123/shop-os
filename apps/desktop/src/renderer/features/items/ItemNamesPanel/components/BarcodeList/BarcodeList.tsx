import { BARCODE_SOURCES } from "@shopos/core";
import { Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { NEW_CODE_SOURCE } from "../../constants";
import { AddEntry } from "../AddEntry";
import { CodeRow } from "../CodeRow";
import { InlineSelect } from "../InlineSelect";
import { BARCODE_LIST_TEST_IDS as TEST_IDS } from "./constants";
import type { IBarcodeListProps, IEditedCode } from "./types";

const SOURCE_OPTIONS = BARCODE_SOURCES.map((value) => ({
  value,
  label: uiText.names.sources[value],
}));

const replaceSource = (
  codes: readonly IEditedCode[],
  target: IEditedCode,
  source: IEditedCode["source"],
) => codes.map((entry) => (entry === target ? { ...entry, source } : entry));

/** The item's barcodes, each with a source picker, plus a box to add one (T049). */
export function BarcodeList({ codes, isDisabled, onChange }: IBarcodeListProps) {
  const text = uiText.names;
  return (
    <Flex direction="column" gap="2">
      <Text weight="bold">{text.barcodes}</Text>
      {codes.length === 0 && <Text color="gray">{text.none}</Text>}
      {codes.map((barcode) => (
        <CodeRow
          key={barcode.code}
          value={barcode.code}
          controls={
            <InlineSelect
              testIds={{ select: TEST_IDS.sourceSelect, option: TEST_IDS.sourceOption }}
              label={fillText(text.sourceFor, { value: barcode.code })}
              value={barcode.source}
              options={SOURCE_OPTIONS}
              isDisabled={isDisabled}
              onChange={(source) => onChange(replaceSource(codes, barcode, source))}
            />
          }
          isDisabled={isDisabled}
          onRemove={() => onChange(codes.filter((other) => other !== barcode))}
        />
      ))}
      <AddEntry
        boxLabel={text.newCode}
        boxPlaceholder={uiText.placeholders.names.barcode}
        buttonLabel={text.addCode}
        isDisabled={isDisabled}
        isListed={(code) => codes.some((barcode) => barcode.code === code)}
        duplicateText={(code) => fillText(text.duplicateCode, { value: code })}
        onAdd={(code) => onChange([...codes, { code, source: NEW_CODE_SOURCE }])}
      />
    </Flex>
  );
}
