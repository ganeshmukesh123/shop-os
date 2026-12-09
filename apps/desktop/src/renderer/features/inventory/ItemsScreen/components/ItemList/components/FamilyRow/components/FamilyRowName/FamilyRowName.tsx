import { Flex, IconButton, Text } from "@radix-ui/themes";
import { fillText } from "../../../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { CLOSED_SYMBOL, FAMILY_ROW_TEST_IDS as TEST_IDS, OPEN_SYMBOL } from "../../constants";
import { familyDetailText } from "../../familyRowWords";
import type { IFamilyRowNameProps } from "./types";

const text = uiText.familyRow;

/**
 * Laid out as an item's name: "▾ Apex Exterior Emulsion" on line 1, starting where item names
 * start, and "Family · 3 base paints × 2 pack sizes · 5 items" under it (design board 2).
 */
export function FamilyRowName({ row, isOpen, onToggle }: IFamilyRowNameProps) {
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
          onClick={onToggle}
        >
          {isOpen ? OPEN_SYMBOL : CLOSED_SYMBOL}
        </IconButton>
        <Text data-testid={TEST_IDS.nameText} size="3" weight="bold">
          {row.name}
        </Text>
      </Flex>
      <Text data-testid={TEST_IDS.detailText} size="1" color="gray" trim="end">
        {familyDetailText(row)}
      </Text>
    </Flex>
  );
}
