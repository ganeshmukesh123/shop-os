import { Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { ITEM_ROW_TEST_IDS as TEST_IDS } from "../../constants";
import type { IItemRowDetailProps } from "./types";

const TEXT = uiText.itemList;

/** A row's second line: code and unit, then in words "Needs correction" or "Inactive" (FR-005). */
export function ItemRowDetail({ row }: IItemRowDetailProps) {
  const isInactive = row.isActive === false;
  return (
    <Text data-testid={TEST_IDS.detailText} size="1" color="gray" trim="end">
      {row.itemCode}
      {TEXT.detailSeparator}
      {row.unit}
      {row.needsCorrection && TEXT.detailSeparator}
      {row.needsCorrection && (
        <Text data-testid={TEST_IDS.warningText} color="orange" weight="medium">
          {TEXT.needsCorrectionWords}
        </Text>
      )}
      {isInactive && TEXT.detailSeparator}
      {isInactive && (
        <Text data-testid={TEST_IDS.inactiveText} weight="medium">
          {TEXT.inactiveWord}
        </Text>
      )}
    </Text>
  );
}
