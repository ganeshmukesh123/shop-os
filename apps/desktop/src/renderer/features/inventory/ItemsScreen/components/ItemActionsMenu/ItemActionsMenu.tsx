import { useRef, type KeyboardEvent, type RefObject } from "react";
import { DropdownMenu, IconButton } from "@radix-ui/themes";
import { rememberReturnFocus } from "../../../../../shared/hooks/useReturnFocus";
import { fillText } from "../../../../../shared/text/fillText";
import { uiText } from "../../../../../shared/text/strings";
import { ITEM_ACTIONS_MENU_TEST_IDS as TEST_IDS, MORE_ACTIONS_SYMBOL } from "./constants";
import type { IItemActionsMenuProps, IItemMenuEntry } from "./types";

const stopEscapeBubble = (keyEvent: KeyboardEvent) => {
  if (keyEvent.key === "Escape") keyEvent.stopPropagation();
};

function renderMenuTrigger(
  isHidden: boolean | undefined,
  triggerRef: RefObject<HTMLButtonElement>,
  label: string,
) {
  if (isHidden) {
    return <span className="shopos-menu-anchor" aria-hidden="true" />;
  }
  return (
    <IconButton
      ref={triggerRef}
      data-testid={TEST_IDS.moreButton}
      size="2"
      variant="soft"
      color="gray"
      aria-label={label}
    >
      {MORE_ACTIONS_SYMBOL}
    </IconButton>
  );
}

/** The ⋯ menu's entries; Adjust stock only when asked, Add variants only for a family's item. */
function buildMenuEntries(props: IItemActionsMenuProps): IItemMenuEntry[] {
  const isInFamily = Boolean(props.item.familyId);
  const addVariantsEntries = isInFamily
    ? [{ label: uiText.family.addVariants.open, onSelect: props.onAddVariants }]
    : [];
  const adjustEntries = props.onMenuAdjust
    ? [{ label: uiText.items.adjust, onSelect: props.onMenuAdjust }]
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
 * grid, where the menu key, Shift+F10 or right-click opens it (spec 021, design board 2).
 */
export function ItemActionsMenu(props: IItemActionsMenuProps) {
  const { item } = props;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const moreActionsLabel = fillText(uiText.items.moreActions, { item: item.name });
  const runEntry = (onSelect: () => void) => () => {
    rememberReturnFocus(props.returnFocusRef?.current ?? triggerRef.current);
    onSelect();
  };
  return (
    <DropdownMenu.Root open={props.isOpen} onOpenChange={props.onOpenChange}>
      <DropdownMenu.Trigger>
        {renderMenuTrigger(props.isTriggerHidden, triggerRef, moreActionsLabel)}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        align="end"
        aria-label={props.isTriggerHidden ? moreActionsLabel : undefined}
        aria-labelledby={props.isTriggerHidden ? "" : undefined}
        onCloseAutoFocus={props.onCloseAutoFocus}
        onKeyDown={stopEscapeBubble}
      >
        {buildMenuEntries(props).map((menuEntry) => (
          <DropdownMenu.Item
            data-testid={TEST_IDS.menuItem}
            key={menuEntry.label}
            onSelect={runEntry(menuEntry.onSelect)}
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
