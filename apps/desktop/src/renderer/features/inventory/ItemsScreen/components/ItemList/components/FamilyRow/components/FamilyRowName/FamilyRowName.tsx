import { Flex, IconButton, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { CLOSED_SYMBOL, FAMILY_ROW_TEST_IDS as TEST_IDS, OPEN_SYMBOL } from "../../constants";
import { familyCorrectionText, familyDetailText } from "../../familyRowWords";
import type { IFamilyRowNameProps } from "./types";

const text = uiText.familyRow;
const separator = uiText.itemList.detailSeparator;

/**
 * Laid out as an item's name: "▾ Apex Exterior Emulsion" on line 1, starting where item names
 * start, and "Family · 3 base paints × 2 pack sizes · 5 items" under it (design board 2).
 */
export function FamilyRowName({ row, isOpen, gridId, onToggle }: IFamilyRowNameProps) {
  const correctionText = familyCorrectionText(row);
  const hasCorrections = correctionText !== null;
  return (
    <Flex direction="column">
      <Flex gap="1" align="center">
        <IconButton
          data-testid={TEST_IDS.toggleButton}
          size="1"
          variant="ghost"
          color="gray"
          highContrast
          aria-label={fillText(isOpen ? text.close : text.open, { name: row.name })}
          aria-expanded={isOpen}
          aria-controls={gridId}
          onClick={onToggle}
        >
          {isOpen ? OPEN_SYMBOL : CLOSED_SYMBOL}
        </IconButton>
        <Text data-testid={TEST_IDS.nameText} size="3" weight="bold" trim="start">
          {row.name}
        </Text>
      </Flex>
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
  );
}
