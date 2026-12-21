import { Flex, Text } from "@radix-ui/themes";
import type { IItem } from "@shopos/core";
import { StatusMessage } from "../../../../../../../shared/components/StatusMessage";
import { useFamilyGrid } from "../../../../../../../shared/grid/useFamilyGrid";
import { uiText } from "../../../../../../../shared/text/strings";
import { FamilyGridTable } from "./components/FamilyGridTable";
import { FamilyGridTabs } from "./components/FamilyGridTabs";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "./constants";
import { resolveFirstFocusId, rowAxisTitleOf, tabIndexOf } from "./gridFocus";
import type { IFamilyGridProps } from "./types";

/** A family's items under its row on Items (spec 021 US3); a third attribute gives tabs. */
export function FamilyGrid(props: IFamilyGridProps) {
  const { grid, error } = useFamilyGrid(props.familyId, props.refreshKey);
  const errorBanner = error && (
    <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
      {error}
    </StatusMessage>
  );
  if (grid === null || grid.tabs.length === 0) {
    const placeholder = grid ? uiText.familyRow.noItemsLeft : `${uiText.common.loading}…`;
    return errorBanner || <Text size="2">{placeholder}</Text>;
  }
  const itemById = new Map<string, IItem>(grid.items.map((item) => [item.id, item]));
  const firstFocusId = resolveFirstFocusId(grid, props.focusVariantId);
  const rowAxisTitle = rowAxisTitleOf(grid.axisKeys[0]);
  const renderTable = (tabIndex: number) => (
    <FamilyGridTable
      tab={grid.tabs[tabIndex]!}
      rowAxisTitle={rowAxisTitle}
      itemById={itemById}
      firstFocusId={firstFocusId}
      handlersFor={props.handlersFor}
    />
  );
  const hasTabs = grid.tabs.length > 1;
  const content = hasTabs ? (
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
      {errorBanner}
      {content}
    </Flex>
  );
}
