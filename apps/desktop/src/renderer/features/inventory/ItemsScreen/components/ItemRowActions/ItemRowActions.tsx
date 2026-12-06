import { Button, Flex } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import type { IItemRowActionsProps } from "./types";
import { ITEM_ROW_ACTIONS_TEST_IDS as TEST_IDS } from "./constants";

/** An item row's buttons: Edit, Adjust stock, Units (spec 002 T037), Names, History, Add variants (T100), Merge (T051) and Deactivate or Reactivate. */
export function ItemRowActions(props: IItemRowActionsProps) {
  const { item } = props;
  const buttons = [
    { label: uiText.items.edit, onClick: props.onEdit },
    { label: uiText.items.adjust, onClick: props.onAdjust },
    { label: uiText.family.units.open, onClick: props.onUnits },
    { label: uiText.names.open, onClick: props.onNames },
    { label: uiText.history.open, onClick: props.onHistory },
    ...(item.familyId
      ? [{ label: uiText.family.addVariants.open, onClick: props.onAddVariants }]
      : []),
    { label: uiText.merge.open, onClick: props.onMerge },
  ];
  return (
    <Flex gap="2" justify="end">
      {buttons.map((button) => (
        <Button
          data-testid={TEST_IDS.actionButton}
          key={button.label}
          size="2"
          variant="soft"
          onClick={button.onClick}
        >
          {button.label}
        </Button>
      ))}
      <Button
        data-testid={TEST_IDS.toggleActiveButton}
        size="2"
        variant="soft"
        color="gray"
        onClick={props.onToggleActive}
      >
        {item.active ? uiText.items.deactivate : uiText.items.reactivate}
      </Button>
    </Flex>
  );
}
