import { Flex, Text } from "@radix-ui/themes";
import type { IItem } from "@shopos/core";
import { StatusMessage } from "../../../../../../../shared/components/StatusMessage";
import { useFamilyGrid } from "../../../../../../../shared/grid/useFamilyGrid";
import { uiText } from "../../../../../../../shared/text/strings";
import { FamilyGridHint } from "./components/FamilyGridHint";
import { FamilyGridTable } from "./components/FamilyGridTable";
import { FamilyGridTabs } from "./components/FamilyGridTabs";
import { axisTitle } from "./axisTitle";
import { firstItemOf, tabIndexOf } from "./gridFocus";
import type { IFamilyGridProps } from "./types";

/**
 * A family's items under its row on Items (spec 021 US3): the bill's grid layout, with each
 * cell opening the item's own actions. A third attribute gives tabs.
 */
export function FamilyGrid(props: IFamilyGridProps) {
  const { grid, error } = useFamilyGrid(props.familyId, props.refreshKey);
  if (error) {
    return (
      <StatusMessage role="danger" label={uiText.status.error}>
        {error}
      </StatusMessage>
    );
  }
  if (grid === null) {
    return <Text size="2">{uiText.common.loading}…</Text>;
  }
  const itemById = new Map<string, IItem>(grid.items.map((item) => [item.id, item]));
  const firstFocusId = props.focusVariantId ?? firstItemOf(grid);
  const renderTable = (tabIndex: number) => (
    <FamilyGridTable
      tab={grid.tabs[tabIndex]!}
      rowAxisTitle={axisTitle(grid.axisKeys[0])}
      itemById={itemById}
      firstFocusId={firstFocusId}
      handlersFor={props.handlersFor}
    />
  );
  const hasTabs = grid.tabs.length > 1;
  const tables = hasTabs ? (
    <FamilyGridTabs
      tabs={grid.tabs}
      firstTabIndex={tabIndexOf(grid, firstFocusId)}
      renderTable={renderTable}
    />
  ) : (
    renderTable(0)
  );
  return (
    <Flex direction="column" gap="2">
      {tables}
      <FamilyGridHint />
    </Flex>
  );
}
