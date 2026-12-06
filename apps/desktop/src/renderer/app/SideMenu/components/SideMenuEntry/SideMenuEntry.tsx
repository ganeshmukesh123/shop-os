import { useState } from "react";
import { Button, Tooltip } from "@radix-ui/themes";
import { SideMenuCount } from "./components/SideMenuCount";
import { describeEntry } from "./entryText";
import { SIDE_MENU_TEST_IDS as TEST_IDS } from "../../constants";
import type { ISideMenuEntryProps } from "./types";

/**
 * Rail: the symbol centred, the count on the corner. Expanded with a count: the name, then the
 * count on its own line, so "3 Needs correction" stays inside the 200 px menu.
 */
function pickEntryClassName(isCollapsed: boolean, hasCount: boolean): string {
  if (isCollapsed) {
    return "shopos-nav-button shopos-nav-button-rail";
  }
  return hasCount ? "shopos-nav-button shopos-nav-button-stacked" : "shopos-nav-button";
}

/**
 * One screen in the side menu. Expanded: its name and the count in words. Collapsed: its symbol,
 * the count as a number, and the name in a tooltip. Always the same Button inside the same
 * Tooltip, so folding the menu keeps this element and its focus (spec 019 edge case).
 */
export function SideMenuEntry({
  entry,
  isCollapsed,
  isCurrent,
  count,
  onSelect,
}: ISideMenuEntryProps) {
  const [isTooltipWanted, setIsTooltipWanted] = useState(false);
  const hasCount = count > 0;
  const { Symbol } = entry;
  return (
    <Tooltip
      content={describeEntry(entry.label, count)}
      side="right"
      open={isCollapsed && isTooltipWanted}
      onOpenChange={setIsTooltipWanted}
    >
      <Button
        size="3"
        data-testid={TEST_IDS.entryButton}
        variant={isCurrent ? "solid" : "soft"}
        aria-label={describeEntry(entry.label, count)}
        aria-current={isCurrent ? "page" : undefined}
        className={pickEntryClassName(isCollapsed, hasCount)}
        onClick={onSelect}
      >
        {isCollapsed ? <Symbol aria-hidden /> : entry.label}
        {hasCount && <SideMenuCount isCollapsed={isCollapsed} count={count} />}
      </Button>
    </Tooltip>
  );
}
