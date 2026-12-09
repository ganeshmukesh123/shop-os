import { useCallback, useEffect, useState } from "react";
import type { IItemListRow } from "@shopos/core";
import { call } from "../../../../shared/api/api";
import { ITEM_ROWS_PAGE_SIZE } from "./constants";
import type { IItemRowsFilter } from "./types";

/**
 * One page of the chosen tile's rows (items.listRows, spec 021); reload() after any change.
 * refreshKey counts reloads, so an open family's grid reads its items again too.
 */
export function useItemRows(filter: IItemRowsFilter) {
  const [rows, setRows] = useState<IItemListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [itemTotal, setItemTotal] = useState(0);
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
      .then((page) => {
        if (isCurrent) {
          setRows(page.rows);
          setTotal(page.total);
          setItemTotal(page.itemTotal);
        }
      })
      .catch(() => {
        // Rows and totals describe one answer, so a failure empties them all
        if (isCurrent) {
          setRows([]);
          setTotal(0);
          setItemTotal(0);
        }
      })
      .finally(() => isCurrent && setLoading(false));
    return () => {
      isCurrent = false;
    };
  }, [filter.tile, filter.query, filter.view, tick]);
  const reload = useCallback(() => setTick((previousTick) => previousTick + 1), []);
  return { rows, total, itemTotal, loading, reload, refreshKey: tick };
}
