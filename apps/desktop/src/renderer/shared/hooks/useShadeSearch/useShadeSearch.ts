import { useEffect, useState } from "react";
import type { ITintShade } from "@shopos/core";
import { call, messageOf } from "../../api/api";
import type { IShadeAnswer, IShadeSearch } from "./types";

const NO_ANSWER: IShadeAnswer = { query: "", shades: [], error: null };

/**
 * The shades matching what is typed (spec 002 T064, T066; tint.shades.search), for the tinting
 * desk and the Tinting screen. Only the latest query's answer or failure is kept, as useItemSearch.
 */
export function useShadeSearch(): IShadeSearch {
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<IShadeAnswer>(NO_ANSWER);

  useEffect(() => {
    if (query === "") {
      setAnswer(NO_ANSWER);
      return undefined;
    }
    let isLatestQuery = true;
    call("tint.shades.search", { query })
      .then((found) => isLatestQuery && setAnswer({ query, shades: found.shades, error: null }))
      .catch(
        (caughtError: unknown) =>
          isLatestQuery && setAnswer({ query, shades: [], error: messageOf(caughtError) }),
      );
    return () => {
      isLatestQuery = false;
    };
  }, [query]);

  const remember = (shade: ITintShade) =>
    setAnswer((current) => ({ ...current, shades: [shade, ...current.shades] }));
  // An answer or failure for an older query never shows under what is typed now
  const isForQuery = query === answer.query;
  const shades = isForQuery ? answer.shades : [];
  const error = isForQuery ? answer.error : null;
  const isNoMatch = query !== "" && isForQuery && error === null && shades.length === 0;
  return { query, shades, error, isNoMatch, setQuery, remember };
}
