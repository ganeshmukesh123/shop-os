import { useEffect, useRef } from "react";
import { Flex, Text } from "@radix-ui/themes";
import type { IFamilyGrid, IItem } from "@shopos/core";
import { StatusMessage } from "../../../../../../../shared/components/StatusMessage";
import { useFamilyGrid } from "../../../../../../../shared/grid/useFamilyGrid";
import { uiText } from "../../../../../../../shared/text/strings";
import { FamilyGridHint } from "./components/FamilyGridHint";
import { FamilyGridTable } from "./components/FamilyGridTable";
import { FamilyGridTabs } from "./components/FamilyGridTabs";
import { FAMILY_GRID_TEST_IDS as TEST_IDS } from "./constants";
import { resolveFirstFocusId, rowAxisTitleOf, tabIndexOf } from "./gridFocus";
import type { IFamilyGridProps } from "./types";

function useFocusCell(grid: IFamilyGrid | null, focusVariantId: string | null, focusSeq?: number) {
  const containerRef = useRef<HTMLDivElement>(null);
  const focusedSeqRef = useRef(0);
  useEffect(() => {
    const targetId =
      grid !== null && grid.tabs.length > 0 ? resolveFirstFocusId(grid, focusVariantId) : null;
    if (targetId !== null && focusSeq !== undefined && focusSeq > focusedSeqRef.current) {
      focusedSeqRef.current = focusSeq;
      const buttons =
        containerRef.current!.querySelectorAll<HTMLButtonElement>("[data-variant-id]");
      Array.from(buttons)
        .find((button) => button.dataset.variantId === targetId)
        ?.focus();
    }
  }, [grid, focusVariantId, focusSeq]);
  return containerRef;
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
  const containerRef = useFocusCell(grid, props.focusVariantId, props.focusSeq);
  if (grid === null || grid.tabs.length === 0) {
    const placeholder = grid ? uiText.familyRow.noItemsLeft : `${uiText.common.loading}…`;
    return error ? <GridErrorBanner error={error} /> : <Text size="2">{placeholder}</Text>;
  }
  const itemById = new Map<string, IItem>(grid.items.map((item) => [item.id, item]));
  const firstFocusId = resolveFirstFocusId(grid, props.focusVariantId);
  const renderTable = (tabIndex: number) => (
    <FamilyGridTable
      tab={grid.tabs[tabIndex]!}
      rowAxisTitle={rowAxisTitleOf(grid.axisKeys[0])}
      itemById={itemById}
      firstFocusId={firstFocusId}
      handlersFor={props.handlersFor}
    />
  );
  const content =
    grid.tabs.length > 1 ? (
      <FamilyGridTabs
        tabs={grid.tabs}
        firstTabIndex={tabIndexOf(grid, firstFocusId)}
        renderTable={renderTable}
      />
    ) : (
      renderTable(0)
    );
  return (
    <Flex ref={containerRef} direction="column" gap="2" className="shopos-family-grid-wrap">
      <GridErrorBanner error={error} />
      {content}
      <FamilyGridHint />
    </Flex>
  );
}
