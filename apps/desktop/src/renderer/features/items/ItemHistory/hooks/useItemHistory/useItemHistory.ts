import { useEffect, useState } from "react";
import type { IItemHistoryEvent } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";

/** The item's history, read when the panel opens (spec 002 T096). */
export function useItemHistory(variantId: string) {
  const [events, setEvents] = useState<IItemHistoryEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Read the history from main once, when the panel opens
  useEffect(() => {
    let isCurrent = true;
    call("items.history", { variantId })
      .then((found) => isCurrent && setEvents(found.events))
      .catch((caughtError: unknown) => isCurrent && setError(messageOf(caughtError)));
    return () => {
      isCurrent = false;
    };
  }, [variantId]);

  return { events, error };
}
