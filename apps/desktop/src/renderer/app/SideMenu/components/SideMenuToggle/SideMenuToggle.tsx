import { DoubleArrowLeftIcon, DoubleArrowRightIcon } from "@radix-ui/react-icons";
import { Box, IconButton, Tooltip } from "@radix-ui/themes";
import { uiText } from "../../../../shared/text/strings";
import { SIDE_MENU_TEST_IDS as TEST_IDS } from "../../constants";
import type { ISideMenuToggleProps } from "./types";

/** The button at the menu's foot: "Collapse menu" or "Expand menu", the same button both ways. */
export function SideMenuToggle({ isCollapsed, onToggle }: ISideMenuToggleProps) {
  const toggleLabel = isCollapsed ? uiText.nav.expand : uiText.nav.collapse;
  const ToggleSymbol = isCollapsed ? DoubleArrowRightIcon : DoubleArrowLeftIcon;
  return (
    <Box mt="auto">
      <Tooltip content={toggleLabel} side="right">
        <IconButton
          size="3"
          variant="ghost"
          color="gray"
          aria-label={toggleLabel}
          data-testid={TEST_IDS.toggleButton}
          onClick={onToggle}
        >
          <ToggleSymbol aria-hidden />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
