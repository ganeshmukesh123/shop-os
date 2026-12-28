import { Flex, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { NEW_CODE_SOURCE } from "../../constants";
import { AddEntry } from "../AddEntry";
import { CodeRow } from "../CodeRow";
import type { IBarcodeListProps } from "./types";

/** The item's barcodes, each with where it came from, plus a box to add one (T049). */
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
          detail={text.sources[barcode.source]}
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
