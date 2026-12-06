import { Box } from "@radix-ui/themes";
import { StatusBadge } from "../../../../../../shared/components/StatusBadge/StatusBadge";
import { describeCount, shortCount } from "../../entryText";
import { SIDE_MENU_TEST_IDS as TEST_IDS } from "../../../../constants";
import type { ISideMenuCountProps } from "./types";

/**
 * The Items count. Expanded: "3 Needs correction" under the name. Rail: "3" or "99+" on the
 * button's corner. Solid and high contrast in both, so it reads on the filled current-screen
 * button in light and dark (spec 019).
 */
export function SideMenuCount({ isCollapsed, count }: ISideMenuCountProps) {
  return (
    <Box as="span" className={isCollapsed ? "shopos-nav-count" : undefined}>
      <StatusBadge
        testId={TEST_IDS.countBadge}
        role="warning"
        size="1"
        variant="solid"
        highContrast
        label={isCollapsed ? shortCount(count) : describeCount(count)}
      />
    </Box>
  );
}
