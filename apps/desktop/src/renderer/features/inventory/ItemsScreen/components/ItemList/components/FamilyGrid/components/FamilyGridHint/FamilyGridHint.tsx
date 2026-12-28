import { Text } from "@radix-ui/themes";
import { uiText } from "../../../../../../../../../shared/text/strings";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";

/** Under the grid: how clicking and right-clicking a cell work. */
export function FamilyGridHint() {
  return (
    <Text data-testid={TEST_IDS.hintText} size="1" color="gray">
      {uiText.familyRow.gridHint}
    </Text>
  );
}
