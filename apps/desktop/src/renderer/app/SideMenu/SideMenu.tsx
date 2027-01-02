import { CounterControls, useRoleAccess } from "../../features/control/AccessGate";
import { Flex, Text } from "@radix-ui/themes";
import { LAYOUT } from "../../shared/constants/layout";
import { uiText } from "../../shared/text/strings";
import { SideMenuEntry } from "./components/SideMenuEntry";
import { SideMenuToggle } from "./components/SideMenuToggle";
import { SIDE_MENU_ENTRIES, SIDE_MENU_TEST_IDS as TEST_IDS } from "./constants";
import type { ISideMenuProps } from "./types";

/**
 * The app's left menu, full width with names or folded to a rail of symbols (spec 019). The
 * entries are the same buttons in both states, so a fold never loses the keyboard focus. The
 * title keeps its place ("SO" when folded) and the top padding stays, so no entry moves up.
 */
export function SideMenu(props: ISideMenuProps) {
  const { isCollapsed, route, needsCorrectionCount, onNavigate, onToggle } = props;
  const { canAccessRoute } = useRoleAccess();
  const visibleEntries = SIDE_MENU_ENTRIES.filter((entry) => canAccessRoute(entry.route));
  return (
    <Flex
      direction="column"
      gap="2"
      py="3"
      px={isCollapsed ? "2" : "3"}
      width={isCollapsed ? LAYOUT.navRailWidth : LAYOUT.navWidth}
      flexShrink="0"
      className="shopos-nav"
      asChild
    >
      <nav data-testid={TEST_IDS.nav} aria-label="Main">
        <Text
          data-testid={TEST_IDS.titleText}
          size="5"
          weight="bold"
          mb="3"
          align={isCollapsed ? "center" : "left"}
          title={uiText.appName}
        >
          {isCollapsed ? uiText.appShortName : uiText.appName}
        </Text>
        {visibleEntries.map((entry) => (
          <SideMenuEntry
            key={entry.route}
            entry={entry}
            isCollapsed={isCollapsed}
            isCurrent={route === entry.route}
            count={entry.route === "items" ? needsCorrectionCount : 0}
            onSelect={() => onNavigate(entry.route)}
          />
        ))}
        <CounterControls collapsed={isCollapsed} />
        <SideMenuToggle isCollapsed={isCollapsed} onToggle={onToggle} />
      </nav>
    </Flex>
  );
}
