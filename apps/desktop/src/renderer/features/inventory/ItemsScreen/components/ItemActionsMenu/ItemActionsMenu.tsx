import { DropdownMenu, IconButton } from "@radix-ui/themes";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import {
  ITEM_ROW_ACTIONS_TEST_IDS as TEST_IDS,
  MORE_ACTIONS_SYMBOL,
} from "../ItemRowActions/constants";
import type { IItemActionsMenuProps, IItemMenuEntry } from "./types";

/** The ⋯ menu's entries in order; Add variants only for an item that belongs to a family. */
function buildMenuEntries(props: IItemActionsMenuProps): IItemMenuEntry[] {
  const isInFamily = Boolean(props.item.familyId);
  // A grid cell has no Adjust stock button beside it, so its menu starts with it
  const adjustEntries = props.isTriggerHidden
    ? [{ label: uiText.items.adjust, onSelect: props.onAdjust }]
    : [];
  const addVariantsEntries = isInFamily
    ? [{ label: uiText.family.addVariants.open, onSelect: props.onAddVariants }]
    : [];
  return [
    ...adjustEntries,
    { label: uiText.items.edit, onSelect: props.onEdit },
    { label: uiText.family.units.open, onSelect: props.onUnits },
    { label: uiText.names.open, onSelect: props.onNames },
    { label: uiText.history.open, onSelect: props.onHistory },
    ...addVariantsEntries,
    { label: uiText.merge.open, onSelect: props.onMerge },
  ];
}

/**
 * An item's ⋯ menu: Edit, Units, Names, History, Add variants, Merge, then Deactivate or
 * Reactivate (spec 002 T102). Used on an item row, and with no ⋯ button on each cell of a family's
 * grid, where the menu key or a right-click opens it (spec 021, design board 2).
 */
export function ItemActionsMenu(props: IItemActionsMenuProps) {
  const { item } = props;
  const moreActionsLabel = fillText(uiText.items.moreActions, { item: item.name });
  return (
    <DropdownMenu.Root open={props.isOpen} onOpenChange={props.onOpenChange}>
      <DropdownMenu.Trigger>
        {props.isTriggerHidden ? (
          <span className="shopos-menu-anchor" aria-hidden="true" />
        ) : (
          <IconButton
            data-testid={TEST_IDS.moreButton}
            size="2"
            variant="soft"
            color="gray"
            aria-label={moreActionsLabel}
          >
            {MORE_ACTIONS_SYMBOL}
          </IconButton>
        )}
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
  );
}
