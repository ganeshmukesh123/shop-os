import { useEffect, useState } from "react";
import { Box, Flex } from "@radix-ui/themes";
import { useRoleAccess } from "../../features/control/AccessGate";
import { ProblemReportButton } from "../../features/control/ProblemReport";
import { ItemsScreen } from "../../features/inventory/ItemsScreen";
import { NewBillScreen } from "../../features/billing/NewBillScreen";
import { BillsScreen } from "../../features/bills/BillsScreen";
import { SettingsScreen } from "../../features/settings/SettingsScreen";
import { TintingScreen } from "../../features/tinting/TintingScreen";
import { call } from "../../shared/api/api";
import { ClockWarnings } from "../ClockWarnings/ClockWarnings";
import { useClockWarnings } from "../ClockWarnings/useClockWarnings";
import { SideMenu } from "../SideMenu";
import { useMenuCollapsed } from "../useMenuCollapsed";
import type { Route } from "./types";
import { APP_TEST_IDS as TEST_IDS } from "./constants";

const FALLBACK_ROUTES: readonly Route[] = ["bill", "bills", "items", "tinting", "settings"];

export function App() {
  const [route, setRoute] = useState<Route>("bill");
  const [negatives, setNegatives] = useState(0);
  const { canAccessRoute } = useRoleAccess();
  const activeRoute: Route = canAccessRoute(route)
    ? route
    : (FALLBACK_ROUTES.find(canAccessRoute) ?? "items");
  const clockWarnings = useClockWarnings(activeRoute);
  const { isMenuCollapsed, toggleMenu } = useMenuCollapsed();

  // Keyboard: Ctrl/Cmd+1..5 to switch screens.
  useEffect(() => {
    const handleKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (!(keyboardEvent.ctrlKey || keyboardEvent.metaKey)) return;
      const map: Record<string, Route> = {
        "1": "items",
        "2": "bill",
        "3": "settings",
        "4": "bills",
        "5": "tinting",
      };
      const shortcutRoute = map[keyboardEvent.key];
      if (shortcutRoute && canAccessRoute(shortcutRoute)) {
        keyboardEvent.preventDefault();
        setRoute(shortcutRoute);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canAccessRoute]);

  useEffect(() => {
    call("items.list", { needsCorrection: true, limit: 1, offset: 0 })
      .then((listResult) => setNegatives(listResult.total))
      .catch(() => {});
  }, [activeRoute]);

  return (
    <Flex height="100vh">
      <SideMenu
        isCollapsed={isMenuCollapsed}
        route={activeRoute}
        needsCorrectionCount={negatives}
        onNavigate={setRoute}
        onToggle={toggleMenu}
      />
      <Box flexGrow="1" p="4" overflow="auto" asChild>
        <main data-testid={TEST_IDS.main}>
          <Flex justify="end" mb="2">
            <ProblemReportButton screen={activeRoute} />
          </Flex>
          <ClockWarnings warnings={clockWarnings} />
          {activeRoute === "items" && <ItemsScreen />}
          {activeRoute === "bill" && <NewBillScreen />}
          {activeRoute === "bills" && <BillsScreen />}
          {activeRoute === "tinting" && <TintingScreen />}
          {activeRoute === "settings" && <SettingsScreen />}
        </main>
      </Box>
    </Flex>
  );
}
