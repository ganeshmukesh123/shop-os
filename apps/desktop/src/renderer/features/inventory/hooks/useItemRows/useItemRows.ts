import { useCallback, useEffect, useState } from "react";
import type { IItemListPage } from "@shopos/core";
import { call } from "../../../../shared/api/api";
import { ITEM_ROWS_PAGE_SIZE } from "./constants";
import type { IItemRowsFilter } from "./types";

const EMPTY_PAGE: IItemListPage = { rows: [], total: 0, itemTotal: 0 };

/**
 * One page of the chosen tile's rows (items.listRows, spec 021); reload() after any change.
 * refreshKey counts reloads, so an open family's grid reads its items again too.
 */
export function useItemRows(filter: IItemRowsFilter) {
  const [page, setPage] = useState<IItemListPage>(EMPTY_PAGE);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    const query = filter.query || undefined;
    call("items.listRows", {
      tile: filter.tile,
      view: filter.view,
      query,
      limit: ITEM_ROWS_PAGE_SIZE,
      offset: 0,
    })
      .then((nextPage) => isCurrent && setPage(nextPage))
      .catch(() => isCurrent && setPage(EMPTY_PAGE))
      .finally(() => isCurrent && setLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [filter.tile, filter.query, filter.view, tick]);
  const reload = useCallback(() => setTick((previousTick) => previousTick + 1), []);
  return {
    rows: page.rows,
    total: page.total,
    itemTotal: page.itemTotal,
    loading,
    reload,
    refreshKey: tick,
  };
}
