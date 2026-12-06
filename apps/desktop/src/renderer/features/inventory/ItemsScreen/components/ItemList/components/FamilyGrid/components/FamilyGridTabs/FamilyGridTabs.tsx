import { Tabs } from "@radix-ui/themes";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "../../constants";
import type { IFamilyGridTabsProps } from "./types";

const tabName = (tabAxes: Record<string, string>) => Object.values(tabAxes).join(" ");

/** With a third attribute, each of its values is a tab over the same grid (research D15). */
export function FamilyGridTabs({ tabs, firstTabIndex, renderTable }: IFamilyGridTabsProps) {
  return (
    <Tabs.Root defaultValue={String(firstTabIndex)}>
      <Tabs.List size="1">
        {tabs.map((tab, tabIndex) => (
          <Tabs.Trigger
            data-testid={TEST_IDS.tab}
            key={tabName(tab.tabAxes)}
            value={String(tabIndex)}
          >
            {tabName(tab.tabAxes)}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab, tabIndex) => (
        <Tabs.Content key={tabName(tab.tabAxes)} value={String(tabIndex)}>
          {renderTable(tabIndex)}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
