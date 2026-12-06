import { Button, DropdownMenu, Flex, IconButton } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ITEM_ROW_ACTIONS_TEST_IDS as TEST_IDS, MORE_ACTIONS_SYMBOL } from "./constants";
import type { IItemRowActionsProps, IRowMenuEntry } from "./types";

/** The ⋯ menu's entries in order; Add variants only for an item that belongs to a family. */
function buildMenuEntries(props: IItemRowActionsProps): IRowMenuEntry[] {
  const isInFamily = Boolean(props.item.familyId);
  const addVariantsEntries = isInFamily
    ? [{ label: uiText.family.addVariants.open, onSelect: props.onAddVariants }]
    : [];
  return [
    { label: uiText.items.edit, onSelect: props.onEdit },
    { label: uiText.family.units.open, onSelect: props.onUnits },
    { label: uiText.names.open, onSelect: props.onNames },
    { label: uiText.history.open, onSelect: props.onHistory },
    ...addVariantsEntries,
    { label: uiText.merge.open, onSelect: props.onMerge },
  ];
}

/**
 * An item row's actions (owner request 2026-12-06, spec 002 T102): Adjust stock stays on the
 * row; Edit, Units, Names, History, Add variants, Merge and Deactivate or Reactivate move into
 * a ⋯ menu, so the row shows the item's data instead of eight buttons.
 */
export function ItemRowActions(props: IItemRowActionsProps) {
  const { item } = props;
  const moreActionsLabel = fillText(uiText.items.moreActions, { item: item.name });
  return (
    <Flex gap="2" justify="end" align="center">
      <Button data-testid={TEST_IDS.adjustButton} size="2" variant="soft" onClick={props.onAdjust}>
        {uiText.items.adjust}
      </Button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <IconButton
            data-testid={TEST_IDS.moreButton}
            size="2"
            variant="soft"
            color="gray"
            aria-label={moreActionsLabel}
          >
            {MORE_ACTIONS_SYMBOL}
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          {buildMenuEntries(props).map((menuEntry) => (
            <DropdownMenu.Item
              data-testid={TEST_IDS.menuItem}
              key={menuEntry.label}
              onSelect={menuEntry.onSelect}
            >
              {menuEntry.label}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator />
          <DropdownMenu.Item data-testid={TEST_IDS.menuItem} onSelect={props.onToggleActive}>
            {item.active ? uiText.items.deactivate : uiText.items.reactivate}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </Flex>
  );
}
