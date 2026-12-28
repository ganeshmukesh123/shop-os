import { useState } from "react";
import type { IItem } from "@shopos/core";
import { call } from "../../../../../shared/api/api";
import { ITEM_SEARCH_LIMIT } from "../../constants";

/** Items found by name, and the ones chosen for labels, in the order chosen (T081). */
export function useLabelItems() {
  const [query, setQueryText] = useState("");
  const [matches, setMatches] = useState<IItem[]>([]);
  const [chosen, setChosen] = useState<IItem[]>([]);
  const setQuery = async (nextQuery: string) => {
    setQueryText(nextQuery);
    setMatches(
      (await call("items.list", { query: nextQuery, limit: ITEM_SEARCH_LIMIT, offset: 0 })).items,
    );
  };
  const add = (item: IItem) => setChosen((current) => [...current, item]);
  const remove = (itemId: string) =>
    setChosen((current) => current.filter((item) => item.id !== itemId));
  const unchosen = matches.filter((match) => !chosen.some((item) => item.id === match.id));
  return { query, setQuery, unchosen, chosen, add, remove };
}
