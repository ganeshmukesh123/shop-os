import { Table, Text } from "@radix-ui/themes";
import { formatRupees } from "@shopos/core";
import { fillText } from "../../../../../../../shared/text/fillText";
import { uiText } from "../../../../../../../shared/text/strings";
import { FAMILY_ITEMS_TABLE_TEST_IDS as TEST_IDS } from "../../constants";
import type { IPriceCellProps } from "../../types";
import { hasPriceChange } from "../../../../editFamilyDraft";
import { CellInput } from "../CellInput";

const TEXT = uiText.editFamily;

/** An item's price field, and "was ₹1,420.00" under it once the price differs (FR-016). */
export function PriceCell({ itemName, priceText, wasPaise, problem, onChange }: IPriceCellProps) {
  const isPriceChanged = wasPaise !== undefined && hasPriceChange(priceText, wasPaise);
  return (
    <Table.Cell>
      <CellInput
        testId={TEST_IDS.priceInput}
        label={fillText(TEXT.priceLabel, { item: itemName })}
        value={priceText}
        placeholder={uiText.placeholders.family.variantPrice}
        problem={problem}
        onChange={onChange}
      />
      {isPriceChanged && (
        <Text as="div" data-testid={TEST_IDS.wasText} size="1" color="gray">
          {fillText(TEXT.was, { price: formatRupees(wasPaise) })}
        </Text>
      )}
    </Table.Cell>
  );
}
