import { Button, Flex, Heading } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { useRoleAccess } from "../../../../control/AccessGate";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "../../constants";
import { ItemsMoreMenu } from "../ItemsMoreMenu";
import type { IItemsScreenHeaderProps } from "./types";

/** The Items title, the More menu and Add item. */
export function ItemsScreenHeader({ onAdd, onChanged, onOpenExisting }: IItemsScreenHeaderProps) {
  const { can } = useRoleAccess();
  const canEditItems = can("item.edit");
  return (
    <Flex justify="between" align="center">
      <Heading data-testid={TEST_IDS.titleHeading} size="6">
        {uiText.items.title}
      </Heading>
      {canEditItems && (
        <Flex gap="3">
          <ItemsMoreMenu
            onImported={onChanged}
            onReversed={onChanged}
            onFamilySaved={onChanged}
            onOpenExisting={onOpenExisting}
          />
          <Button data-testid={TEST_IDS.addButton} size="3" onClick={onAdd}>
            {uiText.items.add}
          </Button>
        </Flex>
      )}
    </Flex>
  );
}
