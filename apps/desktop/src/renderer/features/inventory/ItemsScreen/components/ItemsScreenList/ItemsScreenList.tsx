import { Text } from "@radix-ui/themes";
import { ItemList } from "../ItemList";
import { FamilyGrid } from "../ItemList/components/FamilyGrid";
import { ItemRowActions } from "../ItemRowActions";
import { toListedItem } from "../../listedItems";
import { ITEMS_SCREEN_TEST_IDS as TEST_IDS } from "../../constants";
import type { IItemsScreenListProps } from "./types";

/** The list, each item row's actions, each open family's grid, then the empty text (US2, US3). */
export function ItemsScreenList(props: IItemsScreenListProps) {
  const { list, handlersFor, openFamily, listRef } = props;
  return (
    <>
      <ItemList
        listRef={listRef}
        rows={list.rows}
        renderActions={(row) => {
          const item = toListedItem(row);
          return <ItemRowActions item={item} {...handlersFor(item)} />;
        }}
        openFamilyId={openFamily.openFamilyId}
        onToggleFamily={openFamily.toggleFamily}
        onEditFamily={props.onEditFamily}
        renderGrid={(row) => (
          <FamilyGrid
            // A new search match opens the grid again, focused on that item
            key={`${row.familyId}:${openFamily.focusVariantId ?? ""}`}
            familyId={row.familyId}
            refreshKey={list.refreshKey}
            focusVariantId={openFamily.focusVariantId}
            handlersFor={handlersFor}
          />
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
