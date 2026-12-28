import { StatusBadge } from "../../../../../../shared/components/StatusBadge/StatusBadge";
import { describeCount, shortCount } from "../../entryText";
import { SIDE_MENU_TEST_IDS as TEST_IDS } from "../../../../constants";
import type { ISideMenuCountProps } from "./types";

/**
 * The Items count, on its own line: "3 Needs correction" under the name, or "3" ("99+" above 99)
 * under the symbol in the rail. Solid and high contrast, so it reads on the filled current-screen
 * button in light and dark (spec 019).
 */
export function SideMenuCount({ isCollapsed, count }: ISideMenuCountProps) {
  return (
    <StatusBadge
      testId={TEST_IDS.countBadge}
      role="warning"
      size="1"
      variant="solid"
      highContrast
      label={isCollapsed ? shortCount(count) : describeCount(count)}
    />
  );
}
