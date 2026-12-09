import type { IItemRowsFilter } from "../../../hooks/useItemRows/types";
import { useItemCounts } from "../../../hooks/useItemCounts";
import { useItemRows } from "../../../hooks/useItemRows";
import { uiText } from "../../../../../shared/text/strings";
import { itemRowsOf } from "../../listedItems";
import type { IItemsList } from "./types";

/** The chosen tile's rows and the tile counts, reloaded together (spec 021 FR-003). */
export function useItemsList({ tile, query }: IItemRowsFilter): IItemsList {
  const itemRows = useItemRows({ tile, query });
  const { counts, reload: reloadCounts } = useItemCounts();
  const rows = itemRowsOf(itemRows.rows);
  return {
    rows,
    total: itemRows.total,
    counts,
    isEmpty: itemRows.loading === false && rows.length === 0,
    emptyText: query ? uiText.itemList.noMatch : uiText.itemList.emptyByTile[tile],
    // Every change on this screen can move a count, so the tiles reload with the list
    reload: () => {
      itemRows.reload();
      reloadCounts();
    },
  };
}
