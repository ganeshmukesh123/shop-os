import { Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";

/** Under the grid: how its keys work (design board 2). */
export function FamilyGridHint() {
  return (
    <Text data-testid={TEST_IDS.hintText} size="1" color="gray" className="shopos-family-grid">
      {uiText.familyRow.gridHint}
    </Text>
  );
}
