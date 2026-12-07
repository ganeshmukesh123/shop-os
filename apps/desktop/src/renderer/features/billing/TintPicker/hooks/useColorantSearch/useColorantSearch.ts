import { useEffect, useState } from "react";
import type { IItem } from "@shopos/core";
import { call, messageOf } from "../../../../../shared/api/api";
import { COLORANT_SEARCH_LIMIT } from "../../constants";

/** Items matching what is typed, to add as colorants; main refuses any that is not (NOT_A_COLORANT). */
export function useColorantSearch() {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<IItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Only the latest query's answer or failure is kept, as useItemSearch
  useEffect(() => {
    setError(null);
    setMatches([]);
    if (query === "") {
      return undefined;
    }
    let isLatestQuery = true;
    call("items.search", { query, limit: COLORANT_SEARCH_LIMIT })
      .then(
        (found) =>
          isLatestQuery && setMatches(found.results.flatMap((row) => (row.item ? [row.item] : []))),
      )
      .catch((caughtError: unknown) => isLatestQuery && setError(messageOf(caughtError)));
    return () => {
      isLatestQuery = false;
    };
  }, [query]);

  return { query, matches, error, setQuery };
}
