import { useState } from "react";
import { Button, DropdownMenu } from "@radix-ui/themes";
import { uiText } from "../../../../../shared/text/strings";
import { ItemsToolDialog } from "./components/ItemsToolDialog";
import { ITEMS_MORE_MENU_TEST_IDS as TEST_IDS, ITEMS_TOOLS } from "./constants";
import type { IItemsMoreMenuProps, ItemsTool } from "./types";

/**
 * The Items screen's tools under one More button (owner request 2026-12-06, spec 002 T103).
 * The chosen tool's dialog is shown outside the menu, so it stays open after the menu closes.
 */
export function ItemsMoreMenu(actions: IItemsMoreMenuProps) {
  const [openTool, setOpenTool] = useState<ItemsTool | null>(null);
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <Button data-testid={TEST_IDS.moreButton} size="3" variant="soft" color="gray">
            {uiText.items.more}
            <DropdownMenu.TriggerIcon />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          {ITEMS_TOOLS.map((toolEntry) => (
            <DropdownMenu.Item
              data-testid={TEST_IDS.toolItem}
              key={toolEntry.tool}
              onSelect={() => setOpenTool(toolEntry.tool)}
            >
              {toolEntry.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
      {openTool && (
        <ItemsToolDialog tool={openTool} actions={actions} onClose={() => setOpenTool(null)} />
      )}
    </>
  );
}
