import { Text } from "@radix-ui/themes";
import { ItemList } from "../ItemList";
import { FamilyGrid } from "../ItemList/components/FamilyGrid";
import { ItemRowActions } from "../ItemRowActions";
import { toListedItem } from "../../listedItems";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "../../constants";
import type { IItemsScreenListProps } from "./types";

/** The list, each item row's actions, each open family's grid, then the empty text (US2, US3). */
export function ItemsScreenList({
  list,
  handlersFor,
  openFamily,
  listRef,
  onEditFamily,
}: IItemsScreenListProps) {
  const renderActions = (row: Parameters<typeof toListedItem>[0]) => {
    const item = toListedItem(row);
    return <ItemRowActions item={item} {...handlersFor(item)} />;
  };
  const gridProps = {
    refreshKey: list.refreshKey,
    focusVariantId: openFamily.focusVariantId,
    focusSeq: openFamily.focusSeq,
    handlersFor,
  };
  return (
    <>
      <ItemList
        listRef={listRef}
        rows={list.rows}
        renderActions={renderActions}
        openFamilyId={openFamily.openFamilyId}
        onToggleFamily={openFamily.toggleFamily}
        onEditFamily={onEditFamily}
        renderGrid={(row) => (
          <FamilyGrid key={row.familyId} familyId={row.familyId} {...gridProps} />
        )}
      />
      {list.isEmpty && (
        <Text data-testid={TEST_IDS.emptyText} color="gray">
          {list.emptyText}
        </Text>
      )}
    </>
  );
}
