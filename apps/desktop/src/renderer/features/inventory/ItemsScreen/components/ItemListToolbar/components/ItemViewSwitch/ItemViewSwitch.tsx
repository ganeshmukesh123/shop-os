import { SegmentedControl } from "@radix-ui/themes";
import { ITEM_LIST_VIEWS } from "@shopos/core";
import { uiText } from "../../../../../../../shared/text/strings";
import { ITEM_LIST_TOOLBAR_TEST_IDS as TEST_IDS } from "../../constants";
import type { IItemViewSwitchProps } from "./types";

const TEXT = uiText.itemList;

/** "By family" or "Flat list" (spec 021 FR-010). */
export function ItemViewSwitch({ view, onViewChange }: IItemViewSwitchProps) {
  return (
    <SegmentedControl.Root
      aria-label={TEXT.viewLabel}
      value={view}
      onValueChange={(chosenValue) =>
        onViewChange(ITEM_LIST_VIEWS.find((listView) => listView === chosenValue) ?? view)
      }
    >
      {ITEM_LIST_VIEWS.map((listView) => (
        <SegmentedControl.Item key={listView} data-testid={TEST_IDS.viewOption} value={listView}>
          {TEXT.views[listView]}
        </SegmentedControl.Item>
      ))}
    </SegmentedControl.Root>
  );
}
