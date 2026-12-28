import { Flex, Text } from "@radix-ui/themes";
import { isAxisKey, type IItem } from "@shopos/core";
import { StatusMessage } from "../../../../../../../shared/components/StatusMessage";
import { useFamilyGrid } from "../../../../../../../shared/grid/useFamilyGrid";
import { uiText } from "../../../../../../../shared/text/strings";
import { FamilyGridHint } from "./components/FamilyGridHint";
import { FamilyGridTable } from "./components/FamilyGridTable";
import { FamilyGridTabs } from "./components/FamilyGridTabs";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "./constants";
import type { IFamilyGridProps } from "./types";

/** The side attribute's name for the corner header: "base_type" gives "Base paint". */
export function rowAxisTitleOf(axisKey: string | undefined): string {
  const key = axisKey ?? "";
  const word = isAxisKey(key) ? uiText.familyRow.axisWords[key].one : key;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

const GridErrorBanner = ({ error }: { error: string | null }) =>
  error ? (
    <StatusMessage testId={TEST_IDS.errorMessage} role="danger" label={uiText.status.error}>
      {error}
    </StatusMessage>
  ) : null;

/** A family's items under its row on Items (spec 021 US3); a third attribute gives tabs. */
export function FamilyGrid(props: IFamilyGridProps) {
  const { grid, error } = useFamilyGrid(props.familyId, props.refreshKey);
  if (grid === null || grid.tabs.length === 0) {
    const placeholder = grid ? uiText.familyRow.noItemsLeft : `${uiText.common.loading}…`;
    return error ? <GridErrorBanner error={error} /> : <Text size="2">{placeholder}</Text>;
  }
  const itemById = new Map<string, IItem>(grid.items.map((item) => [item.id, item]));
  const renderTable = (tabIndex: number) => (
    <FamilyGridTable
      tab={grid.tabs[tabIndex]!}
      rowAxisTitle={rowAxisTitleOf(grid.axisKeys[0])}
      itemById={itemById}
      handlersFor={props.handlersFor}
    />
  );
  const content =
    grid.tabs.length > 1 ? (
      <FamilyGridTabs tabs={grid.tabs} renderTable={renderTable} />
    ) : (
      renderTable(0)
    );
  return (
    <Flex direction="column" gap="2" className="shopos-family-grid-wrap">
      <GridErrorBanner error={error} />
      {content}
      <FamilyGridHint />
    </Flex>
  );
}
