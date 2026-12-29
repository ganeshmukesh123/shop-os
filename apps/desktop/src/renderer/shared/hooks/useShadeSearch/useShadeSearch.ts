import { useEffect, useState } from "react";
import type { ITintShade } from "@shopos/core";
import { call, messageOf } from "../../api/api";
import type { IShadeAnswer, IShadeSearch } from "./types";

const NO_ANSWER: IShadeAnswer = { query: "", brandId: undefined, shades: [], error: null };

function rememberShade(
  current: IShadeAnswer,
  shade: ITintShade,
  query: string,
  brandId: string | undefined,
): IShadeAnswer {
  const isOtherBrand = brandId !== undefined && shade.brandId !== brandId;
  if (isOtherBrand) {
    return current;
  }
  const isSameFilter = current.query === query && current.brandId === brandId;
  const baseShades = isSameFilter ? current.shades : [];
  return {
    query,
    brandId,
    error: null,
    shades: [shade, ...baseShades.filter((existing) => existing.id !== shade.id)],
  };
}

/**
 * The shades matching what is typed (spec 002 T064, T066; spec 020 M4 optional brand filter).
 * Only the latest query's answer or failure is kept.
 */
export function useShadeSearch(): IShadeSearch {
  const [query, setQuery] = useState("");
  const [brandId, setBrandId] = useState<string | undefined>(undefined);
  const [answer, setAnswer] = useState<IShadeAnswer>(NO_ANSWER);

  useEffect(() => {
    const isIdle = query === "" && brandId === undefined;
    if (isIdle) {
      setAnswer(NO_ANSWER);
      return undefined;
    }
    let isLatestQuery = true;
    call("tint.shades.search", { query, ...(brandId ? { brandId } : {}) })
      .then(
        (found) =>
          isLatestQuery && setAnswer({ query, brandId, shades: found.shades, error: null }),
      )
      .catch(
        (caughtError: unknown) =>
          isLatestQuery && setAnswer({ query, brandId, shades: [], error: messageOf(caughtError) }),
      );
    return () => {
      isLatestQuery = false;
    };
  }, [query, brandId]);

  const remember = (shade: ITintShade) =>
    setAnswer((current) => rememberShade(current, shade, query, brandId));
  const isCurrentAnswer = query === answer.query && brandId === answer.brandId;
  const shades = isCurrentAnswer ? answer.shades : [];
  const error = isCurrentAnswer ? answer.error : null;
  const hasActiveFilter = query !== "" || brandId !== undefined;
  const isNoMatch = hasActiveFilter && isCurrentAnswer && error === null && shades.length === 0;
  return { query, brandId, shades, error, isNoMatch, setQuery, setBrandId, remember };
}
