import { useState } from "react";
import { Tabs } from "@radix-ui/themes";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import type { IFamilyGridTabsProps } from "./types";

const tabName = (tabAxes: Record<string, string>) => Object.values(tabAxes).join(" ");
const tabKey = (tabAxes: Record<string, string>) => JSON.stringify(Object.values(tabAxes));

/** With a third attribute, each of its values is a tab over the same grid (research D15). */
export function FamilyGridTabs({ tabs, firstTabIndex, renderTable }: IFamilyGridTabsProps) {
  const [chosenKey, setChosenKey] = useState(() => tabKey(tabs[firstTabIndex]!.tabAxes));
  const hasChosen = tabs.some((tab) => tabKey(tab.tabAxes) === chosenKey);
  const shownKey = hasChosen ? chosenKey : tabKey(tabs[0]!.tabAxes);
  return (
    <Tabs.Root value={shownKey} onValueChange={setChosenKey}>
      <Tabs.List size="1">
        {tabs.map((tab) => (
          <Tabs.Trigger
            data-testid={TEST_IDS.tab}
            key={tabKey(tab.tabAxes)}
            value={tabKey(tab.tabAxes)}
          >
            {tabName(tab.tabAxes)}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab, tabIndex) => (
        <Tabs.Content key={tabKey(tab.tabAxes)} value={tabKey(tab.tabAxes)}>
          {renderTable(tabIndex)}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
