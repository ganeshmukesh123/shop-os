import { Flex, IconButton, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { CLOSED_SYMBOL, FAMILY_ROW_TEST_IDS as TEST_IDS, OPEN_SYMBOL } from "../../constants";
import { familyCorrectionText, familyDetailText } from "../../familyRowWords";
import type { IFamilyRowNameProps } from "./types";

const text = uiText.familyRow;
const separator = uiText.itemList.detailSeparator;

/** ▸ or ▾, named "Open Apex Exterior Emulsion", then the family's name over its detail line. */
export function FamilyRowName({ row, isOpen, gridId, onToggle, toggleRef }: IFamilyRowNameProps) {
  const correctionText = familyCorrectionText(row);
  const hasCorrections = correctionText !== null;
  return (
    <Flex gap="2" align="center">
      <IconButton
        ref={toggleRef}
        data-testid={TEST_IDS.toggleButton}
        size="2"
        variant="ghost"
        aria-label={fillText(isOpen ? text.close : text.open, { name: row.name })}
        aria-expanded={isOpen}
        aria-controls={gridId}
        onClick={onToggle}
      >
        <Text size="4">{isOpen ? OPEN_SYMBOL : CLOSED_SYMBOL}</Text>
      </IconButton>
      <Flex direction="column">
        <Text data-testid={TEST_IDS.nameText} size="3" weight="bold" trim="start">
          {row.name}
        </Text>
        <Text data-testid={TEST_IDS.detailText} size="1" color="gray" trim="end">
          {familyDetailText(row)}
          {hasCorrections && separator}
          {hasCorrections && (
            <Text data-testid={TEST_IDS.warningText} color="orange" weight="medium">
              {correctionText}
            </Text>
          )}
        </Text>
      </Flex>
    </Flex>
  );
}
