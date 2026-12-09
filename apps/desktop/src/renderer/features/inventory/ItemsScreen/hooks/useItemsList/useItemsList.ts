import type { IItemRowsFilter } from "../../../hooks/useItemRows/types";
import { useItemCounts } from "../../../hooks/useItemCounts";
import { useItemRows } from "../../../hooks/useItemRows";
import { uiText } from "../../../../../shared/text/strings";
import type { IItemsList } from "./types";

/** The chosen tile's rows and the tile counts, reloaded together (spec 021 FR-003). */
export function useItemsList(filter: IItemRowsFilter): IItemsList {
  const itemRows = useItemRows(filter);
  const { counts, reload: reloadCounts } = useItemCounts();
  return {
    rows: itemRows.rows,
    total: itemRows.total,
    itemTotal: itemRows.itemTotal,
    counts,
    refreshKey: itemRows.refreshKey,
    isEmpty: itemRows.loading === false && itemRows.rows.length === 0,
    emptyText: filter.query ? uiText.itemList.noMatch : uiText.itemList.emptyByTile[filter.tile],
    // Every change on this screen can move a count, so the tiles reload with the list
    reload: () => {
      itemRows.reload();
      reloadCounts();
    },
  };
}
