import { Button, Flex } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ItemActionsMenu } from "../ItemActionsMenu";
import { ITEM_ROW_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";
import type { IItemRowActionsProps } from "./types";

/**
 * An item row's actions (owner request 2026-12-06, spec 002 T102): Adjust stock stays on the
 * row; the rest are in the ⋯ menu, so the row shows the item's data instead of eight buttons.
 */
export function ItemRowActions(props: IItemRowActionsProps) {
  return (
    <Flex gap="2" justify="end" align="center">
      <Button data-testid={TEST_IDS.adjustButton} size="2" variant="soft" onClick={props.onAdjust}>
        {uiText.items.adjust}
      </Button>
      <ItemActionsMenu {...props} />
    </Flex>
  );
}
